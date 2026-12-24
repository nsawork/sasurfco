using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Forecasts;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Application.Sessions;

/// <summary>
/// Resumo do surfista em um período (um ano ou tudo): números grandes, dias surfados, praias, "mar ideal",
/// recordes, sessões por mês e o próximo bom dia. Tudo calculado na hora a partir das sessões (nada guardado à parte).
/// </summary>
public sealed record SurfSummaryDto(
    int? Year,
    IReadOnlyList<int> Years,
    int Sessions,
    double Hours,
    int Spots,
    decimal? ScoreAverage,
    int ScoreCount,
    IReadOnlyList<SummaryDayDto> Days,
    IReadOnlyList<SummarySpotDto> TopSpots,
    IdealSeaDto? IdealSea,
    SummaryRecordsDto Records,
    IReadOnlyList<SummaryMonthDto> Months,
    NextGoodDayDto? NextGoodDay,
    IReadOnlyList<AchievementDto>? Achievements = null);

/// <summary>Um dia com sessão (data no horário de Brasília, "2026-12-18").</summary>
public sealed record SummaryDayDto(DateOnly Date, int Sessions);

public sealed record SummarySpotDto(string Slug, string Name, int Sessions, double Hours);

/// <summary>
/// As condições em que a pessoa mais surfa (pela previsão guardada em cada sessão, então é estimativa).
/// Altura: a faixa de 0,5 m mais comum. Vento: % de sessões com terral/cruzado/maral.
/// </summary>
public sealed record IdealSeaDto(
    double HeightFromM,
    double HeightToM,
    int TerralPercent,
    int CruzadoPercent,
    int MaralPercent,
    double? PeriodS,
    int BasedOnSessions);

public sealed record SummaryRecordDto(Guid SessionId, double Value, string SpotName, DateTime StartedAtUtc);

public sealed record SummaryRecordsDto(
    SummaryRecordDto? BiggestWave,
    SummaryRecordDto? LongestSession,
    SummaryRecordDto? MostEnergy,
    SummaryRecordDto? BestScore);

public sealed record SummaryMonthDto(int Year, int Month, int Sessions);

/// <summary>Melhor horário dos próximos dias nas praias que a pessoa mais surfa, perto do "mar ideal" dela.</summary>
public sealed record NextGoodDayDto(string SpotSlug, string SpotName, DateTime TimeUtc, double WaveHeightM, WindKind? WindKind,
    double? WindSpeedKmh = null);

public interface ISurfSummaryService
{
    /// <summary>
    /// Resumo de um surfista (year = null: desde sempre; year + month: só aquele mês). Só entram as sessões que quem
    /// está vendo pode ver.
    /// </summary>
    Task<SurfSummaryDto> GetAsync(string username, int? year, CancellationToken cancellationToken, int? month = null);
}

/// <summary>Uma sessão já com o que o resumo precisa (entrada do cálculo).</summary>
public sealed record SummarySession(
    Guid Id,
    string SpotSlug,
    string SpotName,
    DateTime StartedAtUtc,
    int? DurationMinutes,
    SessionConditions? Conditions,
    IReadOnlyList<decimal> Scores);

/// <summary>As contas do resumo, sem banco nem rede (por isso dá para testar direto).</summary>
public static class SurfSummaryCalculator
{
    public const int TopSpotsCount = 4;
    public const int MinSessionsForIdealSea = 3;
    public const double HeightBandM = 0.5;

    public static readonly TimeSpan BrazilOffset = TimeSpan.FromHours(-3);

    public static DateOnly LocalDate(DateTime utc) => DateOnly.FromDateTime(utc + BrazilOffset);

    public static SurfSummaryDto Build(IReadOnlyList<SummarySession> sessions, int? year, IReadOnlyList<int> years, NextGoodDayDto? nextGoodDay = null)
    {
        var scores = sessions.SelectMany(s => s.Scores).ToList();
        return new SurfSummaryDto(
            Year: year,
            Years: years,
            Sessions: sessions.Count,
            Hours: Math.Round(sessions.Sum(s => s.DurationMinutes ?? 0) / 60.0, 1),
            Spots: sessions.Select(s => s.SpotSlug).Distinct().Count(),
            ScoreAverage: scores.Count == 0 ? null : decimal.Round(scores.Average(), 2),
            ScoreCount: scores.Count,
            Days: sessions.GroupBy(s => LocalDate(s.StartedAtUtc)).OrderBy(g => g.Key)
                .Select(g => new SummaryDayDto(g.Key, g.Count())).ToList(),
            TopSpots: sessions.GroupBy(s => (s.SpotSlug, s.SpotName))
                .Select(g => new SummarySpotDto(g.Key.SpotSlug, g.Key.SpotName, g.Count(), Math.Round(g.Sum(s => s.DurationMinutes ?? 0) / 60.0, 1)))
                .OrderByDescending(s => s.Sessions).ThenByDescending(s => s.Hours).ThenBy(s => s.Name)
                .Take(TopSpotsCount).ToList(),
            IdealSea: IdealSea(sessions),
            Records: Records(sessions),
            Months: Months(sessions, year),
            NextGoodDay: nextGoodDay);
    }

    public static IdealSeaDto? IdealSea(IReadOnlyList<SummarySession> sessions)
    {
        var withSea = sessions.Where(s => s.Conditions?.WaveHeightM is not null).ToList();
        if (withSea.Count < MinSessionsForIdealSea) return null;

        // Faixa de altura mais comum; no empate, a de nota média maior e depois a de onda maior.
        var band = withSea
            .GroupBy(s => Math.Floor(s.Conditions!.WaveHeightM!.Value / HeightBandM))
            .OrderByDescending(g => g.Count())
            .ThenByDescending(g => g.SelectMany(s => s.Scores).DefaultIfEmpty().Average())
            .ThenByDescending(g => g.Key)
            .First().Key;

        var withWind = sessions.Where(s => s.Conditions?.WindKind is not null).ToList();
        int Percent(WindKind kind) => withWind.Count == 0 ? 0
            : (int)Math.Round(100.0 * withWind.Count(s => s.Conditions!.WindKind == kind) / withWind.Count);
        var periods = sessions.Select(s => s.Conditions?.WavePeriodS).OfType<double>().ToList();

        return new IdealSeaDto(
            HeightFromM: band * HeightBandM,
            HeightToM: (band + 1) * HeightBandM,
            TerralPercent: Percent(WindKind.Terral),
            CruzadoPercent: Percent(WindKind.Cruzado),
            MaralPercent: Percent(WindKind.Maral),
            PeriodS: periods.Count == 0 ? null : Math.Round(periods.Average(), 1),
            BasedOnSessions: withSea.Count);
    }

    public static SummaryRecordsDto Records(IReadOnlyList<SummarySession> sessions)
    {
        SummaryRecordDto? Best(Func<SummarySession, double?> value) => sessions
            .Select(s => (Session: s, Value: value(s)))
            .Where(x => x.Value is not null)
            .OrderByDescending(x => x.Value).ThenBy(x => x.Session.StartedAtUtc) // empate: vale o primeiro a conseguir
            .Select(x => new SummaryRecordDto(x.Session.Id, x.Value!.Value, x.Session.SpotName, x.Session.StartedAtUtc))
            .FirstOrDefault();

        return new SummaryRecordsDto(
            BiggestWave: Best(s => s.Conditions?.WaveHeightM),
            LongestSession: Best(s => s.DurationMinutes),
            MostEnergy: Best(s => s.Conditions?.EnergyJm2),
            BestScore: Best(s => s.Scores.Count == 0 ? null : (double)decimal.Round(s.Scores.Average(), 2)));
    }

    /// <summary>Num ano: os 12 meses (com zero onde não houve sessão). Em "tudo": do primeiro ao último mês com sessão.</summary>
    public static IReadOnlyList<SummaryMonthDto> Months(IReadOnlyList<SummarySession> sessions, int? year)
    {
        var counts = sessions.GroupBy(s => { var d = LocalDate(s.StartedAtUtc); return (d.Year, d.Month); })
            .ToDictionary(g => g.Key, g => g.Count());
        if (year is { } y) return Enumerable.Range(1, 12).Select(m => new SummaryMonthDto(y, m, counts.GetValueOrDefault((y, m)))).ToList();
        if (counts.Count == 0) return [];

        var first = counts.Keys.Min();
        var last = counts.Keys.Max();
        var end = new DateOnly(last.Year, last.Month, 1);
        // Pelo menos 12 meses (terminando no último com sessão): com 1 mês só o gráfico virava um ponto e não aparecia.
        var start = new DateOnly(first.Year, first.Month, 1);
        if (start > end.AddMonths(-11)) start = end.AddMonths(-11);
        var months = new List<SummaryMonthDto>();
        for (var d = start; d <= end; d = d.AddMonths(1))
            months.Add(new SummaryMonthDto(d.Year, d.Month, counts.GetValueOrDefault((d.Year, d.Month))));
        return months;
    }

    /// <summary>
    /// Entre as horas de previsão (de dia: 6h às 17h de Brasília), a mais parecida com o mar ideal: altura dentro da
    /// faixa (com folga de meia faixa) e vento terral ou fraco valem mais. Null se nenhuma hora chega perto.
    /// </summary>
    public static NextGoodDayDto? PickNextGoodDay(IdealSeaDto ideal, IEnumerable<(string Slug, string Name, ForecastHourDto Hour)> hours)
    {
        var mid = (ideal.HeightFromM + ideal.HeightToM) / 2;
        var best = hours
            .Where(x => x.Hour.WaveHeightM is not null)
            .Where(x => (x.Hour.TimeUtc + BrazilOffset).Hour is >= 6 and <= 17)
            .Where(x => Math.Abs(x.Hour.WaveHeightM!.Value - mid) <= HeightBandM)
            .Select(x => (x.Slug, x.Name, x.Hour, Penalty: Math.Abs(x.Hour.WaveHeightM!.Value - mid) + WindPenalty(x.Hour)))
            .OrderBy(x => x.Penalty).ThenBy(x => x.Hour.TimeUtc)
            .FirstOrDefault();
        return best.Slug is null ? null
            : new NextGoodDayDto(best.Slug, best.Name, best.Hour.TimeUtc, best.Hour.WaveHeightM!.Value, best.Hour.WindKind, best.Hour.WindSpeedKmh);
    }

    private static double WindPenalty(ForecastHourDto hour) =>
        hour.WindSpeedKmh is < 8 ? 0 // vento fraco quase não mexe na onda
        : hour.WindKind switch { WindKind.Terral => 0, WindKind.Cruzado => 0.3, WindKind.Maral => 0.6, _ => 0.3 };
}

public sealed class SurfSummaryService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IForecastService forecasts,
    TimeProvider clock,
    ILogger<SurfSummaryService> logger) : ISurfSummaryService
{
    private const int NextGoodDaySpots = 3;
    // 2 dias: o mesmo alcance da linha do tempo do mapa, para o link abrir o mapa direto naquela hora.
    private const int NextGoodDayDays = 2;

    public async Task<SurfSummaryDto> GetAsync(string username, int? year, CancellationToken cancellationToken, int? month = null)
    {
        var normalized = username.Trim().TrimStart('@').ToLowerInvariant();
        var ownerId = await db.UserProfiles.Where(p => p.Username == normalized).Select(p => (Guid?)p.UserId).SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Perfil", username);
        var visible = db.SurfSessions.AsNoTracking().Where(s => s.UserId == ownerId).VisibleTo(currentUser.UserId);

        // Anos com sessão (para o seletor). O ano é o de Brasília: uma sessão às 22h de 31/12 conta no ano que acaba.
        var starts = await visible.Select(s => s.StartedAtUtc).ToListAsync(cancellationToken);
        var years = starts.Select(s => SurfSummaryCalculator.LocalDate(s).Year).Distinct().OrderDescending().ToList();

        // Conquistas são de sempre (não mudam com o ano escolhido).
        var allForAchievements = (await visible
                .Join(db.SurfSpots, s => s.SpotId, spot => spot.Id, (s, spot) => new { s.Id, spot.Slug, spot.Name, s.StartedAtUtc, s.DurationMinutes, s.Conditions })
                .ToListAsync(cancellationToken))
            .Select(r => new SummarySession(r.Id, r.Slug, r.Name, r.StartedAtUtc, r.DurationMinutes, r.Conditions, []))
            .ToList();

        if (year is { } y)
        {
            // Mês (1 a 12) ou o ano inteiro, no horário de Brasília.
            var fromUtc = new DateTime(y, month ?? 1, 1, 0, 0, 0, DateTimeKind.Utc) - SurfSummaryCalculator.BrazilOffset;
            var toUtc = month is null ? fromUtc.AddYears(1) : fromUtc.AddMonths(1);
            visible = visible.Where(s => s.StartedAtUtc >= fromUtc && s.StartedAtUtc < toUtc);
        }

        var rows = await visible
            .Join(db.SurfSpots, s => s.SpotId, spot => spot.Id, (s, spot) => new { s.Id, spot.Slug, spot.Name, s.StartedAtUtc, s.DurationMinutes, s.Conditions })
            .ToListAsync(cancellationToken);
        var ids = rows.Select(r => r.Id).ToList();
        var scores = (await db.SessionScores.AsNoTracking().Where(sc => ids.Contains(sc.SessionId))
                .Select(sc => new { sc.SessionId, sc.Score }).ToListAsync(cancellationToken))
            .ToLookup(sc => sc.SessionId, sc => sc.Score);

        var sessions = rows
            .Select(r => new SummarySession(r.Id, r.Slug, r.Name, r.StartedAtUtc, r.DurationMinutes, r.Conditions, scores[r.Id].ToList()))
            .ToList();

        var summary = SurfSummaryCalculator.Build(sessions, year, years);
        return summary with
        {
            NextGoodDay = await NextGoodDayAsync(ownerId, summary, cancellationToken),
            Achievements = AchievementCalculator.Compute(allForAchievements),
        };
    }

    /// <summary>Só para o próprio surfista e olhando o ano atual (ou tudo): é uma dica para ele, não um dado do passado.</summary>
    private async Task<NextGoodDayDto?> NextGoodDayAsync(Guid ownerId, SurfSummaryDto summary, CancellationToken cancellationToken)
    {
        if (currentUser.UserId != ownerId || summary.IdealSea is null) return null;
        var currentYear = SurfSummaryCalculator.LocalDate(clock.GetUtcNow().UtcDateTime).Year;
        if (summary.Year is { } y && y != currentYear) return null;

        try
        {
            var hours = new List<(string, string, ForecastHourDto)>();
            foreach (var spot in summary.TopSpots.Take(NextGoodDaySpots))
            {
                var forecast = await forecasts.GetSpotForecastAsync(spot.Slug, NextGoodDayDays, cancellationToken);
                hours.AddRange(forecast.Hours.Select(h => (spot.Slug, spot.Name, h)));
            }
            return SurfSummaryCalculator.PickNextGoodDay(summary.IdealSea, hours);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Sem previsão (provedor fora do ar): o resumo sai sem a dica, em vez de dar erro.
            logger.LogWarning(ex, "Resumo sem o próximo bom dia: previsão indisponível");
            return null;
        }
    }
}
