using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Application.Forecasts;

/// <summary>Uma medida de temperatura da água: o dia a que se refere e o valor em °C.</summary>
public sealed record WaterTemperatureReading(DateTime MeasuredAtUtc, double TempC);

/// <summary>Quem mede a temperatura da água (hoje: satélite NASA MUR via NOAA). Trocar de fonte = nova implementação.</summary>
public interface IWaterTemperatureProvider
{
    /// <summary>Texto de crédito da fonte (exibido no app).</summary>
    string SourceName { get; }

    /// <summary>Medida mais recente no ponto de mar mais perto; null se não houver mar medido por perto.</summary>
    Task<WaterTemperatureReading?> GetLatestAsync(double latitude, double longitude, CancellationToken cancellationToken);
}

public interface IWaterTemperatureService
{
    /// <summary>Busca de novo a temperatura dos picos cuja medida guardada já passou de <see cref="WaterTemperatureService.RefreshEvery"/>.</summary>
    Task<int> RefreshAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Atualiza a temperatura da água por satélite de todos os picos. O satélite dá um valor por dia, então basta buscar
/// duas vezes ao dia; uma falha num pico não impede os outros (fica valendo a última medida guardada).
/// </summary>
public sealed class WaterTemperatureService(
    IAppDbContext db,
    IWaterTemperatureProvider provider,
    TimeProvider clock,
    ILogger<WaterTemperatureService> logger) : IWaterTemperatureService
{
    public static readonly TimeSpan RefreshEvery = TimeSpan.FromHours(12);

    /// <summary>Medida mais velha que isso não é mostrada (melhor sem número do que um número muito antigo).</summary>
    public static readonly TimeSpan MaxAge = TimeSpan.FromDays(7);

    public async Task<int> RefreshAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var spots = await db.SurfSpots.ToListAsync(cancellationToken);
        var stored = await db.SpotWaterTemperatures.ToDictionaryAsync(w => w.SpotId, cancellationToken);
        var updated = 0;

        foreach (var spot in spots)
        {
            if (stored.TryGetValue(spot.Id, out var row) && now - row.FetchedAtUtc < RefreshEvery) continue;
            try
            {
                var reading = await provider.GetLatestAsync(spot.ForecastPointLatitude, spot.ForecastPointLongitude, cancellationToken);
                if (reading is null) continue;
                if (row is null)
                {
                    row = new SpotWaterTemperature(spot.Id);
                    db.SpotWaterTemperatures.Add(row);
                }
                row.Update(Math.Round(reading.TempC, 1), reading.MeasuredAtUtc, now);
                updated++;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Temperatura da água indisponível para {Spot}; fica a última medida", spot.Slug);
            }
        }

        await db.SaveChangesAsync(cancellationToken);
        return updated;
    }
}
