using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Application.Notifications;

public interface ISeaAlertService
{
    /// <summary>Cria os alertas do mar de amanhã e limpa avisos velhos. Devolve quantos alertas foram criados.</summary>
    Task<int> RunAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Alerta do mar: para cada surfista com praias favoritas, procura amanhã (6h às 17h de Brasília) a hora mais
/// parecida com o "mar ideal" dele (o mesmo cálculo do resumo). No máximo um alerta por pessoa por dia;
/// sem hora boa, não avisa nada. Roda uma vez por dia (SeaAlertWorker), mas pode ser chamado de novo sem duplicar.
/// </summary>
public sealed class SeaAlertService(IAppDbContext db, IForecastService forecasts, TimeProvider clock, ILogger<SeaAlertService> logger)
    : ISeaAlertService
{
    /// <summary>Avisos mais velhos que isso são apagados.</summary>
    public const int RetentionDays = 90;

    /// <summary>Para quem ainda não tem "mar ideal" (menos de 3 sessões com previsão): ondas de 0,8 a 1,5 m.</summary>
    public static readonly IdealSeaDto DefaultIdeal = new(0.8, 1.5, 0, 0, 0, null, 0);

    public async Task<int> RunAsync(CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        await db.Notifications.Where(n => n.CreatedAtUtc < now.AddDays(-RetentionDays)).ExecuteDeleteAsync(cancellationToken);

        var today = SurfSummaryCalculator.LocalDate(now);
        var tomorrow = today.AddDays(1);
        var todayStartUtc = DateTime.SpecifyKind(today.ToDateTime(TimeOnly.MinValue) - SurfSummaryCalculator.BrazilOffset, DateTimeKind.Utc);

        var favorites = await db.FavoriteSpots.AsNoTracking()
            .Join(db.SurfSpots, f => f.SpotId, s => s.Id, (f, s) => new { f.UserId, s.Slug, s.Name })
            .ToListAsync(cancellationToken);
        var alreadyToday = (await db.Notifications
            .Where(n => n.Type == NotificationType.SeaAlert && n.CreatedAtUtc >= todayStartUtc)
            .Select(n => n.RecipientId).ToListAsync(cancellationToken)).ToHashSet();

        // A previsão de cada praia é buscada uma vez só, mesmo que muita gente tenha ela como favorita.
        var hoursBySpot = new Dictionary<string, IReadOnlyList<ForecastHourDto>>();
        async Task<IReadOnlyList<ForecastHourDto>> TomorrowAsync(string slug)
        {
            if (hoursBySpot.TryGetValue(slug, out var cached)) return cached;
            IReadOnlyList<ForecastHourDto> hours;
            try
            {
                hours = (await forecasts.GetSpotForecastAsync(slug, 2, cancellationToken)).Hours
                    .Where(h => SurfSummaryCalculator.LocalDate(h.TimeUtc) == tomorrow).ToList();
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Alerta do mar: sem previsão para {Spot}", slug);
                hours = [];
            }
            return hoursBySpot[slug] = hours;
        }

        var created = 0;
        foreach (var user in favorites.GroupBy(f => f.UserId).Where(g => !alreadyToday.Contains(g.Key)))
        {
            var ideal = await IdealSeaAsync(user.Key, cancellationToken) ?? DefaultIdeal;
            var candidates = new List<(string, string, ForecastHourDto)>();
            foreach (var spot in user) candidates.AddRange((await TomorrowAsync(spot.Slug)).Select(h => (spot.Slug, spot.Name, h)));

            if (SurfSummaryCalculator.PickNextGoodDay(ideal, candidates) is not { } pick) continue;
            db.Notifications.Add(Notification.SeaAlert(user.Key, pick.SpotSlug, pick.TimeUtc, pick.WaveHeightM, pick.WindKind, now));
            created++;
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Alerta do mar: {Count} aviso(s) para amanhã", created);
        return created;
    }

    /// <summary>O mar ideal da pessoa, pelas condições guardadas nas sessões dela (null se ainda não dá para saber).</summary>
    private async Task<IdealSeaDto?> IdealSeaAsync(Guid userId, CancellationToken cancellationToken)
    {
        var rows = await db.SurfSessions.AsNoTracking().Where(s => s.UserId == userId && s.Conditions != null)
            .Select(s => new { s.Id, s.StartedAtUtc, s.DurationMinutes, s.Conditions })
            .ToListAsync(cancellationToken);
        return SurfSummaryCalculator.IdealSea(rows
            .Select(r => new SummarySession(r.Id, "", "", r.StartedAtUtc, r.DurationMinutes, r.Conditions, []))
            .ToList());
    }
}
