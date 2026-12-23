using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Application.Forecasts;

/// <summary>Uma hora de previsão como o provedor entrega.</summary>
public sealed record ForecastHourData(DateTime TimeUtc, ForecastValues Values);

/// <summary>
/// Quem fornece a previsão (hoje: Open-Meteo). Trocar de provedor = nova implementação desta interface,
/// sem mexer no serviço, nos controllers nem no front.
/// </summary>
public interface IForecastProvider
{
    /// <summary>Texto de crédito exigido pela licença dos dados (exibido no app).</summary>
    string SourceName { get; }

    Task<IReadOnlyList<ForecastHourData>> GetHourlyAsync(double latitude, double longitude, int days, CancellationToken cancellationToken);

    /// <summary>
    /// Vários pontos de uma vez (o mapa). Padrão: um por um; a Open-Meteo sobrescreve com uma consulta só para todos,
    /// para não estourar o limite de pedidos.
    /// </summary>
    async Task<IReadOnlyList<IReadOnlyList<ForecastHourData>>> GetHourlyManyAsync(
        IReadOnlyList<(double Latitude, double Longitude)> points, int days, CancellationToken cancellationToken)
    {
        var result = new List<IReadOnlyList<ForecastHourData>>();
        foreach (var (latitude, longitude) in points) result.Add(await GetHourlyAsync(latitude, longitude, days, cancellationToken));
        return result;
    }
}

public sealed record ForecastHourDto(
    DateTime TimeUtc,
    double? WaveHeightM,
    double? WavePeriodS,
    double? WaveDirectionDeg,
    double? SwellHeightM,
    double? SwellPeriodS,
    double? SwellDirectionDeg,
    double? WindSpeedKmh,
    double? WindDirectionDeg,
    double? WindGustKmh,
    double? SeaLevelM,
    double? EnergyJm2,
    WindKind? WindKind,
    // Clima da hora (null quando o provedor não tem).
    double? AirTempC = null,
    double? ApparentTempC = null,
    double? RainChancePct = null,
    double? RainMm = null,
    double? CloudCoverPct = null,
    int? WeatherCode = null,
    double? UvIndex = null,
    bool? IsDay = null,
    double? WaterTempC = null,
    /// <summary>Roupa sugerida pela temperatura da água (ex.: "3/2 mm"); null sem a temperatura.</summary>
    string? Wetsuit = null);

/// <summary>
/// Previsão de um pico. IsStale = o provedor falhou e estes são os últimos dados guardados.
/// Tides: cheias e secas ESTIMADAS (inclui a anterior a "agora", para saber em que ponto do ciclo estamos).
/// </summary>
public sealed record SpotForecastDto(
    string Slug,
    string Name,
    string? Source,
    DateTime? FetchedAtUtc,
    bool IsStale,
    IReadOnlyList<ForecastHourDto> Hours,
    IReadOnlyList<TideExtremeDto> Tides,
    /// <summary>Dia da medida de temperatura da água por satélite (o mesmo valor vale para todas as horas).</summary>
    DateTime? WaterTempMeasuredAtUtc = null);

/// <summary>Altura das ondas de todos os picos, hora a hora, para o mapa e a linha do tempo.</summary>
public sealed record MapForecastDto(
    IReadOnlyList<DateTime> TimesUtc,
    IReadOnlyList<MapSpotForecastDto> Spots,
    string? Source,
    bool IsStale);

/// <summary>
/// Valores na mesma ordem de TimesUtc (null quando não há dado para aquela hora).
/// SwellDirectionsDeg: de onde vem a ondulação (usa a direção da onda quando o modelo não separa o swell).
/// WindDirectionsDeg: de onde vem o vento.
/// </summary>
public sealed record MapSpotForecastDto(
    string Slug,
    IReadOnlyList<double?> WaveHeightsM,
    IReadOnlyList<double?> SwellDirectionsDeg,
    IReadOnlyList<double?> WindDirectionsDeg,
    IReadOnlyList<double?> WindSpeedsKmh,
    IReadOnlyList<WindKind?> WindKinds);

public interface IForecastService
{
    Task<SpotForecastDto> GetSpotForecastAsync(string slug, int days, CancellationToken cancellationToken);

    Task<SpotForecastDto> GetSpotHistoryAsync(string slug, int days, CancellationToken cancellationToken);

    /// <summary>O que estiver guardado entre dois horários (sem buscar no provedor): usado no dia de uma sessão.</summary>
    Task<SpotForecastDto> GetSpotRangeAsync(string slug, DateTime fromUtc, DateTime toUtc, CancellationToken cancellationToken);

    Task<MapForecastDto> GetMapForecastAsync(int hours, CancellationToken cancellationToken);

    /// <summary>Atualiza a previsão dos picos que passaram de 1 h (chamado em segundo plano; ninguém espera).</summary>
    Task<bool> RefreshAllSpotsAsync(CancellationToken cancellationToken);
}
