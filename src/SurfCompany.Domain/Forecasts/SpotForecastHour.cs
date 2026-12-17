using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Forecasts;

/// <summary>
/// Previsão do mar e do vento para um pico numa hora (UTC). Há no máximo uma linha por pico e hora:
/// quando a previsão é buscada de novo, a linha é atualizada. As horas que já passaram ficam guardadas
/// e formam o histórico.
/// </summary>
public class SpotForecastHour : Entity
{
    public const int SourceMaxLength = 160;

    public Guid SpotId { get; private set; }
    public DateTime TimeUtc { get; private set; }

    // Ondas (mar total): altura em metros, período em segundos, direção de onde vêm em graus (0 = norte).
    public double? WaveHeightM { get; private set; }
    public double? WavePeriodS { get; private set; }
    public double? WaveDirectionDeg { get; private set; }

    // Swell: ondulação que vem de longe, a que mais importa para o surf.
    public double? SwellHeightM { get; private set; }
    public double? SwellPeriodS { get; private set; }
    public double? SwellDirectionDeg { get; private set; }

    // Vento a 10 m de altura.
    public double? WindSpeedKmh { get; private set; }
    public double? WindDirectionDeg { get; private set; }
    public double? WindGustKmh { get; private set; }

    /// <summary>
    /// Nível do mar em relação ao nível médio (m): a maré ESTIMADA por modelo (inclui também efeitos de vento
    /// e pressão). Bom para a tendência (enchendo/secando); horários exatos só com tábua oficial.
    /// </summary>
    public double? SeaLevelM { get; private set; }

    /// <summary>Provedor e modelos de onde os números vieram (ex.: "Open-Meteo · NOAA GFS Wave 0.25°").</summary>
    public string Source { get; private set; } = null!;
    public DateTime FetchedAtUtc { get; private set; }

    private SpotForecastHour() { }

    public SpotForecastHour(Guid spotId, DateTime timeUtc)
    {
        SpotId = spotId;
        TimeUtc = DateTime.SpecifyKind(timeUtc, DateTimeKind.Utc);
    }

    public void Update(ForecastValues values, string source, DateTime fetchedAtUtc)
    {
        WaveHeightM = values.WaveHeightM;
        WavePeriodS = values.WavePeriodS;
        WaveDirectionDeg = values.WaveDirectionDeg;
        SwellHeightM = values.SwellHeightM;
        SwellPeriodS = values.SwellPeriodS;
        SwellDirectionDeg = values.SwellDirectionDeg;
        WindSpeedKmh = values.WindSpeedKmh;
        WindDirectionDeg = values.WindDirectionDeg;
        WindGustKmh = values.WindGustKmh;
        SeaLevelM = values.SeaLevelM;
        Source = source;
        FetchedAtUtc = fetchedAtUtc;
    }
}

/// <summary>Os números de uma hora de previsão. Qualquer um pode faltar (o modelo nem sempre tem tudo).</summary>
public sealed record ForecastValues(
    double? WaveHeightM,
    double? WavePeriodS,
    double? WaveDirectionDeg,
    double? SwellHeightM,
    double? SwellPeriodS,
    double? SwellDirectionDeg,
    double? WindSpeedKmh,
    double? WindDirectionDeg,
    double? WindGustKmh,
    double? SeaLevelM = null);
