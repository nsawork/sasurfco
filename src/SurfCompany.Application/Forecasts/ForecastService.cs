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
    IWaveCalibrationService calibration,
    ILogger<ForecastService> logger) : IForecastService
{
    /// <summary>Por quanto tempo a previsão guardada vale antes de buscar de novo (os modelos atualizam a cada 6 h).</summary>
    public static readonly TimeSpan FreshFor = TimeSpan.FromHours(1);

    /// <summary>
    /// Previsão guardada mais velha que isso aparece como desatualizada. Quem atualiza é o ForecastRefreshWorker,
    /// em segundo plano: os pedidos nunca esperam a busca (só na primeira vez de um pico sem nada guardado).
    /// </summary>
    public static readonly TimeSpan StaleAfter = TimeSpan.FromHours(3);

    /// <summary>Quantos dias buscamos do provedor de cada vez.</summary>
    public const int DaysToFetch = 7;

    /// <summary>
    /// Quantos pontos buscados ao mesmo tempo no mapa (cada um são 3 chamadas). Com 6 (18 chamadas juntas) a Open-Meteo
    /// respondia "muitos pedidos" (429) ou demorava ~6 s em parte delas; 3 é rápido sem exagerar com o serviço grátis.
    /// </summary>
    public const int ParallelFetches = 3;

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

        // Só busca na hora os picos que ainda não têm nada guardado; o resto vem do banco na hora.
        var failed = await RefreshAllAsync(spots, onlyMissing: true, cancellationToken);
        var lastFetch = await LastFetchBySpotAsync(spots.Select(s => s.Id).ToList(), cancellationToken);
        var stale = failed || spots.Any(s => IsStale(lastFetch.GetValueOrDefault(s.Id)));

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
        // Fator de cada praia: quanto da onda de fora chega nela (ver WaveCalibrationService).
        var factors = await calibration.GetFactorsAsync(cancellationToken);
        var result = spots
            .Select(spot =>
            {
                var byTime = bySpot[spot.Id].ToDictionary(r => r.TimeUtc);
                return new MapSpotForecastDto(
                    spot.Slug,
                    times.Select(t => byTime.TryGetValue(t, out var r) ? Scale(r.WaveHeightM, factors.GetValueOrDefault(spot.Id, WaveCalibrationService.DefaultFactor)) : null).ToList(),
                    times.Select(t => byTime.TryGetValue(t, out var r) ? r.SwellDirectionDeg : null).ToList(),
                    times.Select(t => byTime.TryGetValue(t, out var r) ? r.WindDirectionDeg : null).ToList(),
                    times.Select(t => byTime.TryGetValue(t, out var r) ? r.WindSpeedKmh : null).ToList(),
                    times.Select(t => WindRelation.Classify(byTime.TryGetValue(t, out var r) ? r.WindDirectionDeg : null, spot.BeachFacingDeg)).ToList());
            })
            .ToList();

        return new MapForecastDto(times, result, rows.FirstOrDefault()?.Source, stale);
    }

    /// <summary>
    /// Garante que o pico tem previsão: só busca no provedor se não houver nada guardado (o resto é com o worker).
    /// Devolve true se os dados estão desatualizados (mais de 3 h). Se falhar e não houver nada guardado, lança 503.
    /// </summary>
    private async Task<bool> EnsureFreshAsync(SurfSpot spot, CancellationToken cancellationToken)
    {
        // Com previsão guardada o pedido não espera: devolve o que tem (quem atualiza é o worker em segundo plano).
        var stored = await LastFetchAsync(spot.Id, cancellationToken);
        if (stored is not null) return IsStale(stored);

        await refreshLock.WaitAsync(cancellationToken);
        try
        {
            // Outro pedido pode ter atualizado enquanto esperávamos a vez.
            var lastFetch = await LastFetchAsync(spot.Id, cancellationToken);
            if (lastFetch is not null) return IsStale(lastFetch);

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

    /// <summary>
    /// Atualiza a previsão de vários picos de uma vez (o mapa): em vez de um por um, busca até 3 pontos ao mesmo tempo,
    /// e picos que usam o mesmo ponto de previsão (ex.: os do Guarujá virados para leste) viram uma busca só.
    /// O banco é gravado um pico de cada vez, porque o DbContext não aceita uso em paralelo.
    /// Um pico sem previsão não derruba o mapa: ele só aparece sem números. Devolve true se algum ficou desatualizado.
    /// </summary>
    /// <summary>Usado pelo ForecastRefreshWorker: atualiza em segundo plano os picos com previsão de mais de 1 h.</summary>
    public async Task<bool> RefreshAllSpotsAsync(CancellationToken cancellationToken)
    {
        var spots = await db.SurfSpots.AsNoTracking().OrderBy(s => s.Name).ToListAsync(cancellationToken);
        return await RefreshAllAsync(spots, onlyMissing: false, cancellationToken);
    }

    /// <param name="onlyMissing">true (pedido do app): só os picos sem nada guardado. false (worker): os que passaram de 1 h.</param>
    private async Task<bool> RefreshAllAsync(IReadOnlyList<SurfSpot> spots, bool onlyMissing, CancellationToken cancellationToken)
    {
        bool Needs(DateTime? last) => onlyMissing ? last is null : !IsFresh(last);
        var ids = spots.Select(s => s.Id).ToList();
        var known = await LastFetchBySpotAsync(ids, cancellationToken);
        if (!spots.Any(s => Needs(known.GetValueOrDefault(s.Id)))) return false;

        await refreshLock.WaitAsync(cancellationToken);
        try
        {
            // Outro pedido pode ter atualizado enquanto esperávamos a vez.
            var lastBySpot = await LastFetchBySpotAsync(ids, cancellationToken);
            var groups = spots.Where(s => Needs(lastBySpot.GetValueOrDefault(s.Id)))
                .GroupBy(s => (Lat: s.ForecastPointLatitude, Lon: s.ForecastPointLongitude))
                .ToList();

            var watch = System.Diagnostics.Stopwatch.StartNew();
            using var gate = new SemaphoreSlim(ParallelFetches);
            var fetched = await Task.WhenAll(groups.Select(async group =>
            {
                await gate.WaitAsync(cancellationToken);
                try
                {
                    return new PointFetch(group.ToList(), await provider.GetHourlyAsync(group.Key.Lat, group.Key.Lon, DaysToFetch, cancellationToken), null);
                }
                catch (Exception ex) when (ex is not OperationCanceledException)
                {
                    return new PointFetch(group.ToList(), null, ex);
                }
                finally
                {
                    gate.Release();
                }
            }));

            var fetchMs = watch.ElapsedMilliseconds;
            var failed = fetched.Where(r => r.Data is null).ToList();
            foreach (var result in failed)
                logger.LogWarning(result.Error, "Falha ao buscar a previsão de {Spots}", string.Join(", ", result.Spots.Select(s => s.Slug)));
            // Tudo gravado de uma vez (uma consulta para ler o que existe e um único SaveChanges), não pico por pico.
            await SaveManyAsync(fetched.Where(r => r.Data is not null)
                .SelectMany(r => r.Spots.Select(spot => (spot.Id, r.Data!))).ToList(), cancellationToken);
            var stale = failed.Count > 0;
            logger.LogInformation("Mapa: {Points} ponto(s) de previsão buscados em {FetchMs} ms e gravados em {SaveMs} ms",
                groups.Count, fetchMs, watch.ElapsedMilliseconds - fetchMs);
            return stale;
        }
        finally
        {
            refreshLock.Release();
        }
    }

    /// <summary>O resultado da busca de um ponto de previsão (para todos os picos que usam esse ponto).</summary>
    private sealed record PointFetch(IReadOnlyList<SurfSpot> Spots, IReadOnlyList<ForecastHourData>? Data, Exception? Error);

    private async Task<Dictionary<Guid, DateTime?>> LastFetchBySpotAsync(IReadOnlyList<Guid> spotIds, CancellationToken cancellationToken) =>
        await db.SpotForecastHours.Where(h => spotIds.Contains(h.SpotId))
            .GroupBy(h => h.SpotId)
            .Select(g => new { g.Key, Last = (DateTime?)g.Max(h => h.FetchedAtUtc) })
            .ToDictionaryAsync(x => x.Key, x => x.Last, cancellationToken);

    /// <summary>Atualiza as horas que já existem e cria as novas (uma linha por pico e hora).</summary>
    private Task SaveAsync(Guid spotId, IReadOnlyList<ForecastHourData> data, CancellationToken cancellationToken) =>
        SaveManyAsync([(spotId, data)], cancellationToken);

    /// <summary>O mesmo para vários picos de uma vez: lê as horas que já existem com uma consulta só e salva tudo junto.</summary>
    private async Task SaveManyAsync(IReadOnlyList<(Guid SpotId, IReadOnlyList<ForecastHourData> Data)> batch, CancellationToken cancellationToken)
    {
        if (batch.Count == 0) return;
        var now = clock.GetUtcNow().UtcDateTime;
        var spotIds = batch.Select(b => b.SpotId).Distinct().ToList();
        var first = batch.Min(b => b.Data.Min(d => d.TimeUtc));
        var last = batch.Max(b => b.Data.Max(d => d.TimeUtc));

        var existing = await db.SpotForecastHours
            .Where(h => spotIds.Contains(h.SpotId) && h.TimeUtc >= first && h.TimeUtc <= last)
            .ToDictionaryAsync(h => (h.SpotId, h.TimeUtc), cancellationToken);

        foreach (var (spotId, data) in batch)
        {
            foreach (var hour in data)
            {
                if (!existing.TryGetValue((spotId, hour.TimeUtc), out var row))
                {
                    row = new SpotForecastHour(spotId, hour.TimeUtc);
                    db.SpotForecastHours.Add(row);
                }
                row.Update(hour.Values, provider.SourceName, now);
            }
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

        // Água: só a medida do satélite (o modelo da previsão erra ~3° para cima perto da costa). Sem medida recente,
        // fica sem água e sem roupa sugerida.
        var water = await db.SpotWaterTemperatures.AsNoTracking().FirstOrDefaultAsync(w => w.SpotId == spot.Id, cancellationToken);
        var nowUtc = clock.GetUtcNow().UtcDateTime;
        if (water is not null && nowUtc - water.MeasuredAtUtc > WaterTemperatureService.MaxAge) water = null;
        double? waterTemp = water?.TempC;

        var factor = await calibration.GetFactorAsync(spot.Id, cancellationToken);

        var times = rows.Select(r => DateTime.SpecifyKind(r.TimeUtc, DateTimeKind.Utc)).ToList();
        var seaLevel = TideAnalyzer.Smooth(rows.Select(r => r.SeaLevelM).ToList());
        var tides = TideAnalyzer.FindExtremes(times, seaLevel);

        var hours = rows
            .Select((h, i) => new ForecastHourDto(
                times[i],
                Scale(h.WaveHeightM, factor), h.WavePeriodS, h.WaveDirectionDeg,
                Scale(h.SwellHeightM, factor), h.SwellPeriodS, h.SwellDirectionDeg,
                h.WindSpeedKmh, h.WindDirectionDeg, h.WindGustKmh,
                seaLevel[i] is { } level ? Math.Round(level, 2) : null,
                WaveEnergy.JoulesPerSquareMeter(Scale(h.WaveHeightM, factor)),
                WindRelation.Classify(h.WindDirectionDeg, spot.BeachFacingDeg),
                h.AirTempC, h.ApparentTempC, h.RainChancePct, h.RainMm, h.CloudCoverPct, h.WeatherCode, h.UvIndex, h.IsDay,
                waterTemp,
                Wetsuit.Suggest(waterTemp)))
            .Where(h => h.TimeUtc >= from)
            .ToList();

        var shown = rows.Where(r => r.TimeUtc >= from).ToList();
        var fetchedAt = shown.Count > 0 ? shown.Max(r => r.FetchedAtUtc) : (DateTime?)null;
        return new SpotForecastDto(spot.Slug, spot.Name, shown.LastOrDefault()?.Source, fetchedAt, stale, hours, tides, water?.MeasuredAtUtc);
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

    /// <summary>Altura na praia = altura do modelo × fator da praia (2 casas).</summary>
    public static double? Scale(double? heightM, double factor) => heightM is { } h ? Math.Round(h * factor, 2) : null;

    private bool IsFresh(DateTime? lastFetchUtc) =>
        lastFetchUtc is not null && clock.GetUtcNow().UtcDateTime - lastFetchUtc.Value < FreshFor;

    private bool IsStale(DateTime? lastFetchUtc) =>
        lastFetchUtc is null || clock.GetUtcNow().UtcDateTime - lastFetchUtc.Value >= StaleAfter;

    /// <summary>Início da hora atual em UTC (ex.: 14:37 → 14:00).</summary>
    private DateTime CurrentHour()
    {
        var now = clock.GetUtcNow().UtcDateTime;
        return new DateTime(now.Year, now.Month, now.Day, now.Hour, 0, 0, DateTimeKind.Utc);
    }
}
