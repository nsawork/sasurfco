using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Application.Notifications;

/// <summary>
/// Regras dos alertas especiais ("Passou de 1 metrão!", "Uaradei chegando!", "Hoje é dia de Uaradei!").
/// Recebem as horas de um dia nas praias favoritas da pessoa e devolvem a hora a avisar (ou null).
/// </summary>
public static class SeaAlertRules
{
    /// <summary>"Passou de 1 m": acima disso, já arredondado como aparece no app (1,1 m em diante).</summary>
    public const double OneMeter = 1.0;

    /// <summary>Muito sol: nenhuma hora das 8h às 16h com chance de chuva a partir disso.</summary>
    public const double MaxRainChancePct = 20;

    /// <summary>Muito sol: pelo menos esta parte das horas das 8h às 16h com céu limpo ou quase limpo.</summary>
    public const double ClearShare = 2.0 / 3;

    /// <summary>Vento abaixo disso quase não mexe na onda (o mesmo limite do mar ideal).</summary>
    public const double WeakWindKmh = 8;

    /// <summary>A hora de dia (6h às 17h de Brasília) com a maior onda, se passar de 1 m.</summary>
    public static NextGoodDayDto? OverOneMeter(IEnumerable<(string Slug, string Name, ForecastHourDto Hour)> hours)
    {
        var best = hours
            .Where(x => x.Hour.WaveHeightM is { } h && Math.Round(h, 1) > OneMeter)
            .Where(x => LocalHour(x.Hour.TimeUtc) is >= 6 and <= 17)
            .OrderByDescending(x => x.Hour.WaveHeightM).ThenBy(x => x.Hour.TimeUtc)
            .FirstOrDefault();
        return best.Slug is null ? null
            : new NextGoodDayDto(best.Slug, best.Name, best.Hour.TimeUtc, best.Hour.WaveHeightM!.Value, best.Hour.WindKind, best.Hour.WindSpeedKmh);
    }

    /// <summary>
    /// Dia de Uaradei: numa praia com muito sol naquele dia, a hora mais parecida com o mar ideal entre as que têm
    /// vento terral ou fraco. Null se nenhuma praia tem sol e ondas boas juntos.
    /// </summary>
    public static NextGoodDayDto? Uaradei(IdealSeaDto ideal, IEnumerable<(string Slug, string Name, ForecastHourDto Hour)> hours)
    {
        var candidates = hours
            .GroupBy(x => x.Slug)
            .Where(spot => IsVerySunny(spot.Select(x => x.Hour)))
            .SelectMany(spot => spot)
            .Where(x => x.Hour.WindKind == WindKind.Terral || x.Hour.WindSpeedKmh is < WeakWindKmh);
        return SurfSummaryCalculator.PickNextGoodDay(ideal, candidates);
    }

    /// <summary>
    /// Muito sol num dia: das 8h às 16h, nenhuma hora com chance de chuva de 20% ou mais e pelo menos 2/3 delas com
    /// céu limpo ou quase limpo (código 0 ou 1). Sem os dados do clima, não dá para dizer: não é.
    /// </summary>
    public static bool IsVerySunny(IEnumerable<ForecastHourDto> dayHours)
    {
        var daytime = dayHours.Where(h => LocalHour(h.TimeUtc) is >= 8 and <= 16).ToList();
        if (daytime.Count < 6 || daytime.Any(h => h.RainChancePct is not { } rain || rain >= MaxRainChancePct)) return false;
        return daytime.Count(h => h.WeatherCode is 0 or 1) >= daytime.Count * ClearShare;
    }

    private static int LocalHour(DateTime utc) => (utc + SurfSummaryCalculator.BrazilOffset).Hour;
}
