using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Application.Forecasts;

/// <summary>
/// Garante que só uma atualização de previsão aconteça por vez (evita buscar o mesmo pico
/// duas vezes quando chegam pedidos ao mesmo tempo). Um único objeto para a aplicação inteira.
/// </summary>
public sealed class ForecastRefreshLock
{
    private readonly SemaphoreSlim _semaphore = new(1, 1);

    public Task WaitAsync(CancellationToken cancellationToken) => _semaphore.WaitAsync(cancellationToken);

    public void Release() => _semaphore.Release();
}

public sealed class ForecastService(
    IAppDbContext db,
    IForecastProvider provider,
    ForecastRefreshLock refreshLock,
    TimeProvider clock,
    ILogger<ForecastService> logger) : IForecastService
{
    /// <summary>Por quanto tempo a previsão guardada vale antes de buscar de novo (os modelos atualizam a cada 6 h).</summary>
    public static readonly TimeSpan FreshFor = TimeSpan.FromHours(1);

    /// <summary>Quantos dias buscamos do provedor de cada vez.</summary>
    public const int DaysToFetch = 7;

    public async Task<SpotForecastDto> GetSpotForecastAsync(string slug, int days, CancellationToken cancellationToken)
    {
        var spot = await FindSpotAsync(slug, cancellationToken);
        var stale = await EnsureFreshAsync(spot, cancellationToken);

        var from = CurrentHour();
        var to = from.AddDays(Math.Clamp(days, 1, DaysToFetch));
        return await BuildSpotDtoAsync(spot, from, to, stale, cancellationToken);
    }

    public async Task<SpotForecastDto> GetSpotHistoryAsync(string slug, int days, CancellationToken cancellationToken)
    {
        var spot = await FindSpotAsync(slug, cancellationToken);
        var to = CurrentHour();
        var from = to.AddDays(-Math.Clamp(days, 1, 30));
        return await BuildSpotDtoAsync(spot, from, to, stale: false, cancellationToken);
    }

    public async Task<SpotForecastDto> GetSpotRangeAsync(string slug, DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken)
    {
        var spot = await FindSpotAsync(slug, cancellationToken);
        return await BuildSpotDtoAsync(spot, fromUtc, toUtc, stale: false, cancellationToken);
    }

    public async Task<MapForecastDto> GetMapForecastAsync(int hours, CancellationToken cancellationToken)
    {
        var spots = await db.SurfSpots.AsNoTracking().OrderBy(s => s.Name).ToListAsync(cancellationToken);

        var stale = false;
        foreach (var spot in spots)
        {
            try
            {
                stale |= await EnsureFreshAsync(spot, cancellationToken);
            }
            catch (ServiceUnavailableException)
            {
                // Um pico sem previsão não derruba o mapa inteiro: ele só aparece sem números.
                stale = true;
            }
        }

        var from = CurrentHour();
        var times = Enumerable.Range(0, Math.Clamp(hours, 1, 72)).Select(h => from.AddHours(h)).ToList();
        var to = times[^1];
        var spotIds = spots.Select(s => s.Id).ToList();

        var rows = await db.SpotForecastHours.AsNoTracking()
            .Where(h => spotIds.Contains(h.SpotId) && h.TimeUtc >= from && h.TimeUtc <= to)
            .Select(h => new
            {
                h.SpotId,
                h.TimeUtc,
                h.WaveHeightM,
                SwellDirectionDeg = h.SwellDirectionDeg ?? h.WaveDirectionDeg,
                h.WindDirectionDeg,
                h.WindSpeedKmh,
                h.Source
            })
            .ToListAsync(cancellationToken);

        var bySpot = rows.ToLookup(r => r.SpotId);
        var result = spots
            .Select(spot =>
            {
                var byTime = bySpot[spot.Id].ToDictionary(r => r.TimeUtc);
                return new MapSpotForecastDto(
                    spot.Slug,
                    times.Select(t => byTime.TryGetValue(t, out var r) ? r.WaveHeightM : null).ToList(),
                    times.Select(t => byTime.TryGetValue(t, out var r) ? r.SwellDirectionDeg : null).ToList(),
                    times.Select(t => byTime.TryGetValue(t, out var r) ? r.WindDirectionDeg : null).ToList(),
                    times.Select(t => byTime.TryGetValue(t, out var r) ? r.WindSpeedKmh : null).ToList(),
                    times.Select(t => WindRelation.Classify(byTime.TryGetValue(t, out var r) ? r.WindDirectionDeg : null, spot.BeachFacingDeg)).ToList());
            })
            .ToList();

        return new MapForecastDto(times, result, rows.FirstOrDefault()?.Source, stale);
    }

    /// <summary>
    /// Busca a previsão no provedor se a guardada estiver velha. Devolve true se o provedor falhou
    /// e estamos usando dados antigos. Se falhar e não houver nada guardado, lança 503.
    /// </summary>
    private async Task<bool> EnsureFreshAsync(SurfSpot spot, CancellationToken cancellationToken)
    {
        if (IsFresh(await LastFetchAsync(spot.Id, cancellationToken))) return false;

        await refreshLock.WaitAsync(cancellationToken);
        try
        {
            // Outro pedido pode ter atualizado enquanto esperávamos a vez.
            var lastFetch = await LastFetchAsync(spot.Id, cancellationToken);
            if (IsFresh(lastFetch)) return false;

            IReadOnlyList<ForecastHourData> data;
            try
            {
                data = await provider.GetHourlyAsync(spot.ForecastPointLatitude, spot.ForecastPointLongitude, DaysToFetch, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Falha ao buscar a previsão do pico {Spot}", spot.Slug);
                if (lastFetch is null)
                    throw new ServiceUnavailableException("A previsão está indisponível no momento. Tente de novo em alguns minutos.");
                return true;
            }

            await SaveAsync(spot.Id, data, cancellationToken);
            logger.LogInformation("Previsão atualizada para {Spot}: {Hours} horas", spot.Slug, data.Count);
            return false;
        }
        finally
        {
            refreshLock.Release();
        }
    }

    /// <summary>Atualiza as horas que já existem e cria as novas (uma linha por pico e hora).</summary>
    private async Task SaveAsync(Guid spotId, IReadOnlyList<ForecastHourData> data, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var first = data.Min(d => d.TimeUtc);
        var last = data.Max(d => d.TimeUtc);

        var existing = await db.SpotForecastHours
            .Where(h => h.SpotId == spotId && h.TimeUtc >= first && h.TimeUtc <= last)
            .ToDictionaryAsync(h => h.TimeUtc, cancellationToken);

        foreach (var hour in data)
        {
            if (!existing.TryGetValue(hour.TimeUtc, out var row))
            {
                row = new SpotForecastHour(spotId, hour.TimeUtc);
                db.SpotForecastHours.Add(row);
            }
            row.Update(hour.Values, provider.SourceName, now);
        }

        await db.SaveChangesAsync(cancellationToken);
    }

    private async Task<SpotForecastDto> BuildSpotDtoAsync(SurfSpot spot, DateTime from, DateTime to, bool stale, CancellationToken cancellationToken)
    {
        // Busca umas horas a mais antes de "from": a maré precisa saber qual foi a última cheia/seca.
        var rows = await db.SpotForecastHours.AsNoTracking()
            .Where(h => h.SpotId == spot.Id && h.TimeUtc >= from.Add(-TideLookBack) && h.TimeUtc <= to)
            .OrderBy(h => h.TimeUtc)
            .ToListAsync(cancellationToken);

        var times = rows.Select(r => DateTime.SpecifyKind(r.TimeUtc, DateTimeKind.Utc)).ToList();
        var seaLevel = TideAnalyzer.Smooth(rows.Select(r => r.SeaLevelM).ToList());
        var tides = TideAnalyzer.FindExtremes(times, seaLevel);

        var hours = rows
            .Select((h, i) => new ForecastHourDto(
                times[i],
                h.WaveHeightM, h.WavePeriodS, h.WaveDirectionDeg,
                h.SwellHeightM, h.SwellPeriodS, h.SwellDirectionDeg,
                h.WindSpeedKmh, h.WindDirectionDeg, h.WindGustKmh,
                seaLevel[i] is { } level ? Math.Round(level, 2) : null,
                WaveEnergy.JoulesPerSquareMeter(h.WaveHeightM),
                WindRelation.Classify(h.WindDirectionDeg, spot.BeachFacingDeg)))
            .Where(h => h.TimeUtc >= from)
            .ToList();

        var shown = rows.Where(r => r.TimeUtc >= from).ToList();
        var fetchedAt = shown.Count > 0 ? shown.Max(r => r.FetchedAtUtc) : (DateTime?)null;
        return new SpotForecastDto(spot.Slug, spot.Name, shown.LastOrDefault()?.Source, fetchedAt, stale, hours, tides);
    }

    /// <summary>Quanto olhar para trás para achar a última cheia/seca (a maré troca a cada ~6 h).</summary>
    private static readonly TimeSpan TideLookBack = TimeSpan.FromHours(12);

    private async Task<SurfSpot> FindSpotAsync(string slug, CancellationToken cancellationToken)
    {
        var normalized = slug.Trim().ToLowerInvariant();
        return await db.SurfSpots.AsNoTracking().SingleOrDefaultAsync(s => s.Slug == normalized, cancellationToken)
            ?? throw new NotFoundException("Pico", slug);
    }

    private Task<DateTime?> LastFetchAsync(Guid spotId, CancellationToken cancellationToken) =>
        db.SpotForecastHours.Where(h => h.SpotId == spotId).MaxAsync(h => (DateTime?)h.FetchedAtUtc, cancellationToken);

    private bool IsFresh(DateTime? lastFetchUtc) =>
        lastFetchUtc is not null && clock.GetUtcNow().UtcDateTime - lastFetchUtc.Value < FreshFor;

    /// <summary>Início da hora atual em UTC (ex.: 14:37 → 14:00).</summary>
    private DateTime CurrentHour()
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return new DateTime(now.Year, now.Month, now.Day, now.Hour, 0, 0, DateTimeKind.Utc);
    }
}
