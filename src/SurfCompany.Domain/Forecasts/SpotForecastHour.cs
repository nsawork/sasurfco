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

    // Clima (Open-Meteo, modelo padrão da região): ar, chuva, nuvens, tipo de tempo, UV e dia/noite.
    public double? AirTempC { get; private set; }
    public double? ApparentTempC { get; private set; }
    /// <summary>Chance de chuva naquela hora (%).</summary>
    public double? RainChancePct { get; private set; }
    public double? RainMm { get; private set; }
    public double? CloudCoverPct { get; private set; }
    /// <summary>Código do tempo da OMM (0 = céu limpo, 3 = nublado, 61 = chuva fraca, 95 = trovoada...).</summary>
    public int? WeatherCode { get; private set; }
    public double? UvIndex { get; private set; }
    public bool? IsDay { get; private set; }

    /// <summary>Não usada desde 2026-12-23: a temperatura da água vem do satélite (SpotWaterTemperature), não do modelo.</summary>
    public double? WaterTempC { get; private set; }

    /// <summary>Provedor e modelos de onde os números vieram (ex.: "Open-Meteo · Météo-France MFWAM").</summary>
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
        // Vento, maré e clima podem faltar numa busca (a Open-Meteo às vezes barra essa parte): aí fica o que já estava
        // guardado para esta hora, em vez de apagar. As ondas sempre vêm novas.
        if (values.WindSpeedKmh is not null || values.WindDirectionDeg is not null)
        {
            WindSpeedKmh = values.WindSpeedKmh;
            WindDirectionDeg = values.WindDirectionDeg;
            WindGustKmh = values.WindGustKmh;
        }
        SeaLevelM = values.SeaLevelM ?? SeaLevelM;
        if (values.AirTempC is not null || values.WeatherCode is not null)
        {
            AirTempC = values.AirTempC;
            ApparentTempC = values.ApparentTempC;
            RainChancePct = values.RainChancePct;
            RainMm = values.RainMm;
            CloudCoverPct = values.CloudCoverPct;
            WeatherCode = values.WeatherCode;
            UvIndex = values.UvIndex;
            IsDay = values.IsDay;
        }
        WaterTempC = values.WaterTempC ?? WaterTempC;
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
    double? SeaLevelM = null,
    double? AirTempC = null,
    double? ApparentTempC = null,
    double? RainChancePct = null,
    double? RainMm = null,
    double? CloudCoverPct = null,
    int? WeatherCode = null,
    double? UvIndex = null,
    bool? IsDay = null,
    double? WaterTempC = null);
