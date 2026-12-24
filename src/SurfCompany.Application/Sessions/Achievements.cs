using System.Globalization;
using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Application.Sessions;

/// <summary>
/// Uma conquista (selo). Unlocked = já conquistada, com a data e a sessão que deu a conquista (é dela a foto do
/// "Story / Feed"). Progress/Target = quanto falta ("7 de 10 sessões"); conquistada, Progress fica igual ao Target.
/// </summary>
public sealed record AchievementDto(
    string Id,
    string Group,
    string Title,
    string Description,
    bool Unlocked,
    DateTime? UnlockedAtUtc,
    Guid? SessionId,
    double Progress,
    double Target);

/// <summary>
/// Regras das conquistas (combinadas com o Nicolas em 24/12/2026), calculadas na hora a partir das sessões, na ordem
/// em que aconteceram. Nada fica guardado à parte: apagar uma sessão "desfaz" o que ela deu.
/// <list type="bullet">
/// <item>Sessões: 1ª, 5, 10, 20, 30, 40, 50 e 100.</item>
/// <item>Horas na água: 10, 30, 50 e 100.</item>
/// <item>Picos: 1ª vez em cada pico; 3, 5 e 10 picos diferentes.</item>
/// <item>Ondas: 1ª onda de 1 m, 1,5 m e 2 m (o mar naquela hora, pela previsão guardada na sessão).</item>
/// <item>Constância: 4 semanas seguidas com sessão (semana de segunda a domingo, horário de Brasília).</item>
/// </list>
/// </summary>
public static class AchievementCalculator
{
    public static readonly int[] SessionMarks = [1, 5, 10, 20, 30, 40, 50, 100];
    public static readonly int[] HourMarks = [10, 30, 50, 100];
    public static readonly int[] SpotMarks = [3, 5, 10];
    public static readonly double[] WaveMarks = [1.0, 1.5, 2.0];
    public const int StreakWeeks = 4;

    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");

    public static IReadOnlyList<AchievementDto> Compute(IReadOnlyList<SummarySession> sessions)
    {
        var ordered = sessions.OrderBy(s => s.StartedAtUtc).ThenBy(s => s.Id).ToList();
        var result = new List<AchievementDto>();

        AchievementDto Got(string id, string group, string title, string description, SummarySession s, double target) =>
            new(id, group, title, description, true, s.StartedAtUtc, s.Id, target, target);
        AchievementDto Missing(string id, string group, string title, string description, double progress, double target) =>
            new(id, group, title, description, false, null, null, Math.Min(progress, target), target);

        // Sessões
        foreach (var mark in SessionMarks)
        {
            var (id, title) = ($"sessoes-{mark}", mark == 1 ? "1ª sessão" : $"{mark} sessões");
            var description = mark == 1 ? "Registrou a primeira sessão." : $"Registrou {mark} sessões.";
            result.Add(ordered.Count >= mark ? Got(id, "sessoes", title, description, ordered[mark - 1], mark)
                : Missing(id, "sessoes", title, description, ordered.Count, mark));
        }

        // Horas na água (soma das durações, na ordem)
        var minutes = 0;
        var hourHits = new Dictionary<int, SummarySession>();
        foreach (var s in ordered)
        {
            minutes += s.DurationMinutes ?? 0;
            foreach (var mark in HourMarks.Where(m => !hourHits.ContainsKey(m) && minutes >= m * 60)) hourHits[mark] = s;
        }
        foreach (var mark in HourMarks)
        {
            var (id, title, description) = ($"horas-{mark}", $"{mark} horas na água", $"Somou {mark} horas surfando.");
            result.Add(hourHits.TryGetValue(mark, out var s) ? Got(id, "horas", title, description, s, mark)
                : Missing(id, "horas", title, description, Math.Round(minutes / 60.0, 1), mark));
        }

        // Picos: 1ª vez em cada um (só as conquistadas: não tem "falta" para um pico que nunca foi) e picos diferentes.
        var seen = new List<string>();
        var spotHits = new Dictionary<int, SummarySession>();
        foreach (var s in ordered)
        {
            if (seen.Contains(s.SpotSlug)) continue;
            seen.Add(s.SpotSlug);
            result.Add(Got($"pico-{s.SpotSlug}", "picos", $"1ª vez em {s.SpotName}", $"Primeira sessão em {s.SpotName}.", s, 1));
            foreach (var mark in SpotMarks.Where(m => seen.Count == m)) spotHits[mark] = s;
        }
        foreach (var mark in SpotMarks)
        {
            var (id, title, description) = ($"picos-{mark}", $"{mark} picos diferentes", $"Surfou em {mark} picos diferentes.");
            result.Add(spotHits.TryGetValue(mark, out var s) ? Got(id, "picos", title, description, s, mark)
                : Missing(id, "picos", title, description, seen.Count, mark));
        }

        // Ondas: a primeira sessão com o mar daquele tamanho (arredondado como o app mostra).
        var biggest = ordered.Select(s => s.Conditions?.WaveHeightM).OfType<double>().DefaultIfEmpty(0).Max();
        foreach (var mark in WaveMarks)
        {
            var label = mark.ToString("0.#", PtBr);
            var (id, title, description) = ($"onda-{mark.ToString("0.0", CultureInfo.InvariantCulture)}", $"1ª onda de {label} m", $"Surfou um mar de {label} m.");
            var first = ordered.FirstOrDefault(s => s.Conditions?.WaveHeightM is { } h && Math.Round(h, 1) >= mark);
            result.Add(first is not null ? Got(id, "ondas", title, description, first, mark)
                : Missing(id, "ondas", title, description, Math.Round(biggest, 1), mark));
        }

        // Constância: semanas seguidas com sessão.
        var (streakAt, bestStreak) = Streak(ordered);
        const string streakId = "constancia-4";
        const string streakTitle = "4 semanas seguidas";
        const string streakDescription = "Surfou em 4 semanas seguidas.";
        result.Add(streakAt is not null ? Got(streakId, "constancia", streakTitle, streakDescription, streakAt, StreakWeeks)
            : Missing(streakId, "constancia", streakTitle, streakDescription, bestStreak, StreakWeeks));

        return result;
    }

    /// <summary>A sessão que completou a 4ª semana seguida (null se ainda não) e a maior sequência até agora.</summary>
    private static (SummarySession? At, int Best) Streak(IReadOnlyList<SummarySession> ordered)
    {
        var best = 0;
        var run = 0;
        DateOnly? lastWeek = null;
        SummarySession? at = null;
        foreach (var s in ordered)
        {
            var week = WeekStart(SurfSummaryCalculator.LocalDate(s.StartedAtUtc));
            if (week == lastWeek) continue;
            run = lastWeek is { } previous && previous.AddDays(7) == week ? run + 1 : 1;
            lastWeek = week;
            best = Math.Max(best, run);
            if (at is null && run >= StreakWeeks) at = s;
        }
        return (at, best);
    }

    /// <summary>Segunda-feira da semana.</summary>
    private static DateOnly WeekStart(DateOnly day) => day.AddDays(-(((int)day.DayOfWeek + 6) % 7));

    /// <summary>Nome de uma conquista pelo id ("sessoes-10" → "10 sessões"); spotName serve para "pico-…".</summary>
    public static string TitleOf(string id, string? spotName)
    {
        var dash = id.IndexOf('-');
        var (group, value) = dash < 0 ? (id, "") : (id[..dash], id[(dash + 1)..]);
        return group switch
        {
            "sessoes" => value == "1" ? "1ª sessão" : $"{value} sessões",
            "horas" => $"{value} horas na água",
            "pico" => $"1ª vez em {spotName ?? value}",
            "picos" => $"{value} picos diferentes",
            "onda" => $"1ª onda de {value.Replace('.', ',').Replace(",0", "")} m",
            "constancia" => $"{value} semanas seguidas",
            _ => "Nova conquista",
        };
    }

    /// <summary>Ids das conquistas já conquistadas.</summary>
    public static HashSet<string> UnlockedIds(IReadOnlyList<SummarySession> sessions) =>
        Compute(sessions).Where(a => a.Unlocked).Select(a => a.Id).ToHashSet();
}

public interface IAchievementService
{
    /// <summary>Todas as minhas conquistas (com as minhas sessões privadas também).</summary>
    Task<IReadOnlyList<AchievementDto>> GetMineAsync(CancellationToken cancellationToken);

    /// <summary>As conquistas que uma sessão minha acabou de dar ao ser publicada (para o aviso "Nova conquista!").</summary>
    Task<IReadOnlyList<AchievementDto>> NewFromSessionAsync(Guid sessionId, CancellationToken cancellationToken);

    /// <summary>Ids já conquistados por alguém (antes de publicar uma sessão, para comparar depois).</summary>
    Task<HashSet<string>> UnlockedIdsAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>Compara com o "antes" e cria um aviso no sino para cada conquista nova, ligado à sessão publicada.</summary>
    Task GrantNewAsync(Guid userId, Guid sessionId, HashSet<string> before, CancellationToken cancellationToken);
}

public sealed class AchievementService(IAppDbContext db, ICurrentUser currentUser, TimeProvider clock) : IAchievementService
{
    public async Task<IReadOnlyList<AchievementDto>> GetMineAsync(CancellationToken cancellationToken) =>
        AchievementCalculator.Compute(await SessionsOfAsync(currentUser.RequireUserId(), cancellationToken));

    public async Task<IReadOnlyList<AchievementDto>> NewFromSessionAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var ids = await db.Notifications.AsNoTracking()
            .Where(n => n.RecipientId == me && n.Type == NotificationType.Achievement && n.SessionId == sessionId)
            .Select(n => n.AchievementId).ToListAsync(cancellationToken);
        if (ids.Count == 0) return [];
        var all = AchievementCalculator.Compute(await SessionsOfAsync(me, cancellationToken));
        return all.Where(a => a.Unlocked && ids.Contains(a.Id)).ToList();
    }

    public async Task<HashSet<string>> UnlockedIdsAsync(Guid userId, CancellationToken cancellationToken) =>
        AchievementCalculator.UnlockedIds(await SessionsOfAsync(userId, cancellationToken));

    public async Task GrantNewAsync(Guid userId, Guid sessionId, HashSet<string> before, CancellationToken cancellationToken)
    {
        var after = AchievementCalculator.UnlockedIds(await SessionsOfAsync(userId, cancellationToken));
        var now = clock.GetUtcNow().UtcDateTime;
        foreach (var id in after.Except(before))
            db.Notifications.Add(Notification.Achievement(userId, sessionId, id, now));
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>Todas as sessões da pessoa (inclusive as privadas), já no formato do cálculo.</summary>
    private async Task<IReadOnlyList<SummarySession>> SessionsOfAsync(Guid userId, CancellationToken cancellationToken) =>
        (await db.SurfSessions.AsNoTracking().Where(s => s.UserId == userId)
            .Join(db.SurfSpots, s => s.SpotId, spot => spot.Id, (s, spot) => new { s.Id, spot.Slug, spot.Name, s.StartedAtUtc, s.DurationMinutes, s.Conditions })
            .ToListAsync(cancellationToken))
        .Select(r => new SummarySession(r.Id, r.Slug, r.Name, r.StartedAtUtc, r.DurationMinutes, r.Conditions, []))
        .ToList();
}
