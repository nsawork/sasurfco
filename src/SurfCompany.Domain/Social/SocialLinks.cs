using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Social;

/// <summary>Alguém segue alguém (um lado só, sem precisar de aprovação). Único por par no banco.</summary>
public class Follow : Entity
{
    public Guid FollowerId { get; private set; }
    public Guid FolloweeId { get; private set; }

    private Follow() { }

    public Follow(Guid followerId, Guid followeeId)
    {
        if (followerId == followeeId) throw new DomainException("Você não pode seguir a si mesmo.");
        FollowerId = followerId;
        FolloweeId = followeeId;
    }
}

public enum FriendshipStatus
{
    Pending,
    Accepted
}

/// <summary>
/// Amizade: começa como pedido (Pending) de Requester para Addressee; só quem recebeu pode aceitar.
/// Recusar ou desfazer a amizade apaga a linha (assim dá para pedir de novo no futuro).
/// </summary>
public class Friendship : Entity
{
    public Guid RequesterId { get; private set; }
    public Guid AddresseeId { get; private set; }
    public FriendshipStatus Status { get; private set; }
    public DateTime? AcceptedAtUtc { get; private set; }

    private Friendship() { }

    public Friendship(Guid requesterId, Guid addresseeId, DateTime nowUtc)
    {
        if (requesterId == addresseeId) throw new DomainException("Você não pode pedir amizade para si mesmo.");
        RequesterId = requesterId;
        AddresseeId = addresseeId;
        CreatedAtUtc = nowUtc;
        Status = FriendshipStatus.Pending;
    }

    public bool Involves(Guid userId) => RequesterId == userId || AddresseeId == userId;

    /// <summary>O outro lado da amizade, visto por <paramref name="userId"/>.</summary>
    public Guid OtherThan(Guid userId) => RequesterId == userId ? AddresseeId : RequesterId;

    public void Accept(Guid byUserId, DateTime nowUtc)
    {
        if (byUserId != AddresseeId) throw new DomainException("Só quem recebeu o pedido pode aceitar.");
        if (Status == FriendshipStatus.Accepted) return; // aceitar de novo não muda nada
        Status = FriendshipStatus.Accepted;
        AcceptedAtUtc = nowUtc;
    }
}
