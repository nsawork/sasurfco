using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Application.Notifications;

/// <summary>
/// Um aviso como a tela mostra. Curtidas na mesma sessão chegam juntas numa linha só:
/// Actor = quem curtiu por último e OthersCount = quantos mais ("Bia e mais 3 curtiram...").
/// </summary>
public sealed record NotificationDto(
    Guid Id,
    NotificationType Type,
    SessionAuthorDto? Actor,
    int OthersCount,
    Guid? SessionId,
    string? SessionSpotName,
    string? SessionPhotoUrl,
    Guid? CommentId,
    string? CommentText,
    decimal? Score,
    SeaAlertDto? SeaAlert,
    AchievementNoticeDto? Achievement,
    DateTime CreatedAtUtc,
    bool IsRead);

public sealed record SeaAlertDto(string SpotSlug, string SpotName, DateTime TimeUtc, double WaveHeightM, WindKind? WindKind,
    SeaAlertKind Kind = SeaAlertKind.BestOfDay, double? WindSpeedKmh = null);

/// <summary>Nova conquista: qual (id) e o nome para mostrar ("10 sessões", "1ª vez em São Pedro").</summary>
public sealed record AchievementNoticeDto(string Id, string Title);

public sealed record NotificationListDto(IReadOnlyList<NotificationDto> Items, int UnreadCount);

public sealed record UnreadCountDto(int Count);

public interface INotificationService
{
    Task<NotificationListDto> ListMineAsync(CancellationToken cancellationToken);
    Task<UnreadCountDto> CountUnreadAsync(CancellationToken cancellationToken);
    Task MarkAllReadAsync(CancellationToken cancellationToken);
}

public sealed class NotificationService(IAppDbContext db, ICurrentUser currentUser, TimeProvider clock) : INotificationService
{
    /// <summary>Quantos avisos a lista mostra (depois de juntar as curtidas).</summary>
    public const int PageSize = 60;

    /// <summary>Quantos avisos crus são lidos do banco para montar a lista (curtidas agrupadas ocupam várias linhas).</summary>
    private const int RawLimit = 300;

    public async Task<NotificationListDto> ListMineAsync(CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var rows = await (
            from n in db.Notifications.AsNoTracking()
            where n.RecipientId == me
            orderby n.CreatedAtUtc descending
            select new
            {
                n.Id, n.Type, n.SessionId, n.CommentId, n.Score, n.SpotSlug, n.TargetTimeUtc, n.WaveHeightM, n.WindKind, n.AlertKind, n.WindSpeedKmh, n.AchievementId,
                n.CreatedAtUtc, IsRead = n.ReadAtUtc != null,
                Actor = db.UserProfiles.Where(p => p.UserId == n.ActorId)
                    .Select(p => new SessionAuthorDto(p.Username, p.DisplayName, p.AvatarUrl)).FirstOrDefault(),
                SessionSpot = db.SurfSessions.Where(s => s.Id == n.SessionId)
                    .Join(db.SurfSpots, s => s.SpotId, spot => spot.Id, (s, spot) => spot.Name).FirstOrDefault(),
                Photo = db.SessionPhotos.Where(p => p.SessionId == n.SessionId).OrderBy(p => p.Order).Select(p => p.Url).FirstOrDefault(),
                Comment = db.SessionComments.Where(c => c.Id == n.CommentId).Select(c => c.Text).FirstOrDefault(),
                AlertSpot = db.SurfSpots.Where(s => s.Slug == n.SpotSlug).Select(s => s.Name).FirstOrDefault(),
            })
            .Take(RawLimit)
            .ToListAsync(cancellationToken);

        var items = new List<NotificationDto>();
        var likeGroups = new Dictionary<Guid, int>(); // sessão -> posição na lista
        foreach (var r in rows)
        {
            if (r.Type == NotificationType.SessionLiked && r.SessionId is { } sid && likeGroups.TryGetValue(sid, out var at))
            {
                // Curtida mais antiga na mesma sessão: só soma no "e mais N" (e conta como não lida se for).
                var group = items[at];
                items[at] = group with { OthersCount = group.OthersCount + 1, IsRead = group.IsRead && r.IsRead };
                continue;
            }
            if (r.Type == NotificationType.SessionLiked && r.SessionId is { } first) likeGroups[first] = items.Count;

            var alert = r.Type == NotificationType.SeaAlert && r.SpotSlug is { } slug && r.TargetTimeUtc is { } time
                ? new SeaAlertDto(slug, r.AlertSpot ?? slug, time, r.WaveHeightM ?? 0, r.WindKind, r.AlertKind, r.WindSpeedKmh)
                : null;
            var achievement = r.Type == NotificationType.Achievement && r.AchievementId is { } aid
                ? new AchievementNoticeDto(aid, AchievementCalculator.TitleOf(aid, r.SessionSpot))
                : null;
            items.Add(new NotificationDto(r.Id, r.Type, r.Actor, 0, r.SessionId, r.SessionSpot, r.Photo, r.CommentId, r.Comment,
                r.Score, alert, achievement, r.CreatedAtUtc, r.IsRead));
        }

        return new NotificationListDto(items.Take(PageSize).ToList(), await CountAsync(me, cancellationToken));
    }

    public async Task<UnreadCountDto> CountUnreadAsync(CancellationToken cancellationToken) =>
        new(await CountAsync(currentUser.RequireUserId(), cancellationToken));

    public async Task MarkAllReadAsync(CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var now = clock.GetUtcNow().UtcDateTime;
        await db.Notifications.Where(n => n.RecipientId == me && n.ReadAtUtc == null)
            .ExecuteUpdateAsync(set => set.SetProperty(n => n.ReadAtUtc, now), cancellationToken);
    }

    /// <summary>Não lidos, contando as curtidas de uma mesma sessão como 1 (igual à lista).</summary>
    private async Task<int> CountAsync(Guid me, CancellationToken cancellationToken)
    {
        var unread = db.Notifications.Where(n => n.RecipientId == me && n.ReadAtUtc == null);
        var others = await unread.CountAsync(n => n.Type != NotificationType.SessionLiked, cancellationToken);
        var likedSessions = await unread.Where(n => n.Type == NotificationType.SessionLiked).Select(n => n.SessionId).Distinct().CountAsync(cancellationToken);
        return others + likedSessions;
    }
}

/// <summary>
/// Cria e apaga avisos dentro das ações que já existem (curtir, comentar, seguir...). Só mexe no contexto:
/// quem chama salva junto com a própria ação, então ou entra tudo ou nada.
/// </summary>
public static class NotificationWriter
{
    /// <summary>Avisa (se não for para si mesmo e se o mesmo aviso ainda não existir).</summary>
    public static async Task NotifyAsync(this IAppDbContext db, Guid recipientId, Guid actorId, NotificationType type, DateTime nowUtc,
        CancellationToken cancellationToken, Guid? sessionId = null, Guid? commentId = null)
    {
        if (recipientId == actorId) return;
        var exists = await db.Notifications.AnyAsync(n => n.RecipientId == recipientId && n.ActorId == actorId && n.Type == type
            && n.SessionId == sessionId && n.CommentId == commentId, cancellationToken);
        if (!exists) db.Notifications.Add(Notification.Social(recipientId, actorId, type, nowUtc, sessionId, commentId));
    }

    /// <summary>Nota de juiz: uma por juiz e sessão; dar outra nota atualiza o mesmo aviso.</summary>
    public static async Task NotifyScoreAsync(this IAppDbContext db, Guid recipientId, Guid judgeId, Guid sessionId, decimal score,
        DateTime nowUtc, CancellationToken cancellationToken)
    {
        if (recipientId == judgeId) return;
        var existing = await db.Notifications.SingleOrDefaultAsync(n => n.RecipientId == recipientId && n.ActorId == judgeId
            && n.Type == NotificationType.SessionScored && n.SessionId == sessionId, cancellationToken);
        if (existing is null)
            db.Notifications.Add(Notification.Social(recipientId, judgeId, NotificationType.SessionScored, nowUtc, sessionId, score: score));
        else existing.ChangeScore(score, nowUtc);
    }

    /// <summary>Desfaz um aviso (descurtiu, tirou a nota, deixou de seguir...).</summary>
    public static Task RemoveNotificationsAsync(this IAppDbContext db, Guid actorId, NotificationType type, CancellationToken cancellationToken,
        Guid? sessionId = null, Guid? commentId = null, Guid? recipientId = null) =>
        db.Notifications.Where(n => n.ActorId == actorId && n.Type == type
                && (sessionId == null || n.SessionId == sessionId)
                && (commentId == null || n.CommentId == commentId)
                && (recipientId == null || n.RecipientId == recipientId))
            .ExecuteDeleteAsync(cancellationToken);
}

public static class NotificationsModule
{
    public static IServiceCollection AddNotificationsModule(this IServiceCollection services)
    {
        services.AddScoped<INotificationService, NotificationService>();
        services.AddScoped<ISeaAlertService, SeaAlertService>();
        services.AddScoped<IPushService, PushService>();
        return services;
    }
}
