using System.Collections.Concurrent;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Forecasts;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Tests.Integration.Fakes;

/// <summary>Guarda os e-mails "enviados" para o teste ler o link de redefinição.</summary>
public sealed class FakeEmailSender : IEmailSender
{
    public ConcurrentDictionary<string, string> ResetLinksByEmail { get; } = new(StringComparer.OrdinalIgnoreCase);

    public Task SendPasswordResetAsync(string email, string resetLink, CancellationToken cancellationToken)
    {
        ResetLinksByEmail[email] = resetLink;
        return Task.CompletedTask;
    }
}

/// <summary>Armazenamento de imagens em memória (não chama o Cloudinary).</summary>
public sealed class FakeImageStorage : IImageStorage
{
    public bool IsConfigured { get; set; } = true;
    public ConcurrentBag<string> Deleted { get; } = [];

    public Task<StoredImage> UploadAsync(Stream content, string fileName, string folder, CancellationToken cancellationToken)
    {
        var id = $"{folder}/{Guid.NewGuid():N}";
        return Task.FromResult(new StoredImage($"https://imagens.teste/{id}.jpg", id));
    }

    public Task DeleteAsync(string storageId, CancellationToken cancellationToken)
    {
        Deleted.Add(storageId);
        return Task.CompletedTask;
    }

    public string LockedPreviewUrl(string url) => $"{url}?borrada";
}

/// <summary>
/// Provedor de previsão falso: devolve dados previsíveis (sem internet) e conta quantas vezes foi chamado.
/// Fail = true simula a Open-Meteo fora do ar.
/// </summary>
public sealed class FakeForecastProvider(TimeProvider clock) : IForecastProvider
{
    private int _calls;

    public string SourceName => "Fonte de teste";
    public bool Fail { get; set; }
    public int Calls => _calls;

    public Task<IReadOnlyList<ForecastHourData>> GetHourlyAsync(double latitude, double longitude, int days, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref _calls);
        if (Fail) throw new HttpRequestException("Provedor de teste fora do ar.");

        var now = clock.GetUtcNow().UtcDateTime;
        // Como a Open-Meteo (past_days=1): começa no dia anterior, então uma sessão de "2 horas atrás" logo depois da
        // meia-noite UTC (21h–23h em Brasília) ainda encontra a previsão daquela hora.
        var start = new DateTime(now.Year, now.Month, now.Day, 0, 0, 0, DateTimeKind.Utc).AddDays(-1);
        IReadOnlyList<ForecastHourData> hours = Enumerable.Range(0, (days + 1) * 24)
            .Select(h => new ForecastHourData(start.AddHours(h), new ForecastValues(
                WaveHeightM: 1.2, WavePeriodS: 10, WaveDirectionDeg: 170,
                SwellHeightM: 0.9, SwellPeriodS: 11, SwellDirectionDeg: 165,
                WindSpeedKmh: 8, WindDirectionDeg: 90, WindGustKmh: 15,
                AirTempC: 26, ApparentTempC: 28, RainChancePct: 20, RainMm: 0, CloudCoverPct: 40,
                WeatherCode: 2, UvIndex: 7, IsDay: true)))
            .ToList();
        return Task.FromResult(hours);
    }
}

/// <summary>Satélite falso da temperatura da água: o teste escolhe o valor (null = sem mar medido por perto).</summary>
public sealed class FakeWaterTemperatureProvider : IWaterTemperatureProvider
{
    public double? TempC { get; set; } = 25.46;
    public DateTime MeasuredAtUtc { get; set; } = DateTime.UtcNow.AddDays(-1);
    public int Calls;

    public string SourceName => "Satélite de teste";

    public Task<WaterTemperatureReading?> GetLatestAsync(double latitude, double longitude, CancellationToken cancellationToken)
    {
        Interlocked.Increment(ref Calls);
        return Task.FromResult(TempC is { } t ? new WaterTemperatureReading(MeasuredAtUtc, t) : null);
    }
}

/// <summary>Relógio que o teste pode adiantar (ex.: simular minutos passando).</summary>
public sealed class MutableTimeProvider : TimeProvider
{
    public TimeSpan Offset { get; set; }

    public override DateTimeOffset GetUtcNow() => TimeProvider.System.GetUtcNow() + Offset;
}
