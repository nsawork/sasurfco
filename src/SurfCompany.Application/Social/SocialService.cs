using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Notifications;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Notifications;
using SurfCompany.Domain.Social;

namespace SurfCompany.Application.Social;

/// <summary>
/// Seguir e amizade. Seguir é de um lado só; amizade é um pedido que a outra pessoa aceita.
/// Ao aceitar, os dois passam a se seguir automaticamente.
/// </summary>
public sealed class SocialService(IAppDbContext db, ICurrentUser currentUser, TimeProvider clock) : ISocialService
{
    public async Task<RelationshipDto> GetRelationshipAsync(string username, CancellationToken cancellationToken)
    {
        var target = await FindUserIdAsync(username, cancellationToken);
        return await RelationshipAsync(currentUser.UserId, target, cancellationToken);
    }

    public async Task<RelationshipDto> FollowAsync(string username, CancellationToken cancellationToken)
    {
        var (me, target) = await ResolveAsync(username, cancellationToken);
        if (!await db.Follows.AnyAsync(f => f.FollowerId == me && f.FolloweeId == target, cancellationToken))
        {
            db.Follows.Add(new Follow(me, target)); // seguir a si mesmo é recusado aqui (regra da entidade)
            await db.NotifyAsync(target, me, NotificationType.NewFollower, clock.GetUtcNow().UtcDateTime, cancellationToken);
            await SaveIgnoringDuplicateAsync(cancellationToken);
        }
        return await RelationshipAsync(me, target, cancellationToken);
    }

    public async Task<RelationshipDto> UnfollowAsync(string username, CancellationToken cancellationToken)
    {
        var (me, target) = await ResolveAsync(username, cancellationToken);
        await db.Follows.Where(f => f.FollowerId == me && f.FolloweeId == target).ExecuteDeleteAsync(cancellationToken);
        await db.RemoveNotificationsAsync(me, NotificationType.NewFollower, cancellationToken, recipientId: target);
        return await RelationshipAsync(me, target, cancellationToken);
    }

    /// <summary>
    /// Pede amizade. Se a outra pessoa já tinha me pedido, aceitar é o mais natural: viramos amigos na hora.
    /// Pedir de novo (ou já sendo amigos) não muda nada.
    /// </summary>
    public async Task<RelationshipDto> RequestFriendshipAsync(string username, CancellationToken cancellationToken)
    {
        var (me, target) = await ResolveAsync(username, cancellationToken);
        var existing = await FindFriendshipAsync(me, target, cancellationToken);
        var now = clock.GetUtcNow().UtcDateTime;

        if (existing is null)
        {
            db.Friendships.Add(new Friendship(me, target, now));
            await db.NotifyAsync(target, me, NotificationType.FriendRequest, now, cancellationToken);
        }
        else if (existing.Status == FriendshipStatus.Pending && existing.AddresseeId == me)
            await AcceptAsync(existing, me, now, cancellationToken);

        await SaveIgnoringDuplicateAsync(cancellationToken);
        return await RelationshipAsync(me, target, cancellationToken);
    }

    /// <summary>Desfaz a amizade, cancela o pedido que eu fiz ou recusa o que recebi. Quem segue continua seguindo.</summary>
    public async Task<RelationshipDto> RemoveFriendshipAsync(string username, CancellationToken cancellationToken)
    {
        var (me, target) = await ResolveAsync(username, cancellationToken);
        await db.Friendships
            .Where(f => (f.RequesterId == me && f.AddresseeId == target) || (f.RequesterId == target && f.AddresseeId == me))
            .ExecuteDeleteAsync(cancellationToken);
        // O pedido some dos avisos dos dois lados (cancelado ou recusado).
        await db.RemoveNotificationsAsync(me, NotificationType.FriendRequest, cancellationToken, recipientId: target);
        await db.RemoveNotificationsAsync(target, NotificationType.FriendRequest, cancellationToken, recipientId: me);
        return await RelationshipAsync(me, target, cancellationToken);
    }

    public async Task<IReadOnlyList<FriendRequestDto>> ListFriendRequestsAsync(CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        return await (
            from f in db.Friendships.AsNoTracking()
            where f.AddresseeId == me && f.Status == FriendshipStatus.Pending
            join p in db.UserProfiles on f.RequesterId equals p.UserId
            orderby f.CreatedAtUtc descending
            select new FriendRequestDto(f.Id, new SessionAuthorDto(p.Username, p.DisplayName, p.AvatarUrl), f.CreatedAtUtc))
            .Take(100)
            .ToListAsync(cancellationToken);
    }

    public async Task AcceptFriendRequestAsync(Guid requestId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var request = await FindRequestToMeAsync(requestId, me, cancellationToken);
        await AcceptAsync(request, me, clock.GetUtcNow().UtcDateTime, cancellationToken);
        await SaveIgnoringDuplicateAsync(cancellationToken);
    }

    public async Task DeclineFriendRequestAsync(Guid requestId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var request = await FindRequestToMeAsync(requestId, me, cancellationToken);
        if (request.Status != FriendshipStatus.Pending) throw new ConflictException("Esse pedido já foi aceito.");
        db.Friendships.Remove(request);
        await db.RemoveNotificationsAsync(request.RequesterId, NotificationType.FriendRequest, cancellationToken, recipientId: me);
        await db.SaveChangesAsync(cancellationToken);
    }

    /// <summary>
    /// Aceita e garante que os dois se sigam (cria só o que faltar). Quem pediu recebe "aceitou seu pedido";
    /// o aviso do pedido sai da minha lista (já foi respondido). Os "seguir" criados aqui não geram aviso de seguidor.
    /// </summary>
    private async Task AcceptAsync(Friendship friendship, Guid me, DateTime now, CancellationToken cancellationToken)
    {
        friendship.Accept(me, now);
        await db.NotifyAsync(friendship.RequesterId, me, NotificationType.FriendAccepted, now, cancellationToken);
        await db.RemoveNotificationsAsync(friendship.RequesterId, NotificationType.FriendRequest, cancellationToken, recipientId: me);
        await EnsureFollowAsync(friendship.RequesterId, friendship.AddresseeId, cancellationToken);
        await EnsureFollowAsync(friendship.AddresseeId, friendship.RequesterId, cancellationToken);
    }

    private async Task EnsureFollowAsync(Guid follower, Guid followee, CancellationToken cancellationToken)
    {
        if (!await db.Follows.AnyAsync(f => f.FollowerId == follower && f.FolloweeId == followee, cancellationToken))
            db.Follows.Add(new Follow(follower, followee));
    }

    private async Task<Friendship> FindRequestToMeAsync(Guid requestId, Guid me, CancellationToken cancellationToken) =>
        await db.Friendships.SingleOrDefaultAsync(f => f.Id == requestId && f.AddresseeId == me, cancellationToken)
            ?? throw new NotFoundException("Pedido de amizade", requestId); // pedido de outra pessoa = "não existe" para mim

    private Task<Friendship?> FindFriendshipAsync(Guid a, Guid b, CancellationToken cancellationToken) =>
        db.Friendships.SingleOrDefaultAsync(
            f => (f.RequesterId == a && f.AddresseeId == b) || (f.RequesterId == b && f.AddresseeId == a), cancellationToken);

    private async Task<RelationshipDto> RelationshipAsync(Guid? me, Guid target, CancellationToken cancellationToken)
    {
        if (me is not { } viewer) return new RelationshipDto(false, false, false, FriendshipState.None, null);
        if (viewer == target) return new RelationshipDto(true, false, false, FriendshipState.None, null);

        var friendship = await db.Friendships.AsNoTracking().SingleOrDefaultAsync(
            f => (f.RequesterId == viewer && f.AddresseeId == target) || (f.RequesterId == target && f.AddresseeId == viewer), cancellationToken);
        var state = friendship switch
        {
            null => FriendshipState.None,
            { Status: FriendshipStatus.Accepted } => FriendshipState.Friends,
            _ when friendship.RequesterId == viewer => FriendshipState.PendingSent,
            _ => FriendshipState.PendingReceived
        };

        return new RelationshipDto(
            false,
            await db.Follows.AnyAsync(f => f.FollowerId == viewer && f.FolloweeId == target, cancellationToken),
            await db.Follows.AnyAsync(f => f.FollowerId == target && f.FolloweeId == viewer, cancellationToken),
            state,
            state == FriendshipState.PendingReceived ? friendship!.Id : null);
    }

    private async Task<(Guid Me, Guid Target)> ResolveAsync(string username, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        return (me, await FindUserIdAsync(username, cancellationToken));
    }

    private async Task<Guid> FindUserIdAsync(string username, CancellationToken cancellationToken)
    {
        var normalized = username.Trim().TrimStart('@').ToLowerInvariant();
        return await db.UserProfiles.Where(p => p.Username == normalized).Select(p => (Guid?)p.UserId).SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Perfil", username);
    }

    private async Task SaveIgnoringDuplicateAsync(CancellationToken cancellationToken)
    {
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException ex) when (ex.InnerException?.Message.Contains("duplicate", StringComparison.OrdinalIgnoreCase) == true)
        {
        }
    }
}

public static class SocialModule
{
    public static IServiceCollection AddSocialModule(this IServiceCollection services)
    {
        services.AddScoped<IFeedService, FeedService>();
        services.AddScoped<IInteractionService, InteractionService>();
        services.AddScoped<ISocialService, SocialService>();
        return services;
    }
}
