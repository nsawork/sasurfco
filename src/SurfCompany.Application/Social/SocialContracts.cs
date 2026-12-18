using System.ComponentModel.DataAnnotations;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Application.Social;

/// <summary>Aba do feed: Explore = todas as sessões públicas; Following = só de quem você segue.</summary>
public enum FeedTab
{
    Explore,
    Following
}

public sealed record CommentDto(
    Guid Id,
    SessionAuthorDto Author,
    string Text,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc,
    decimal? AuthorScore, // nota que o autor do comentário deu para a sessão (se deu)
    bool IsMine,
    bool CanDelete,
    Guid? ParentId, // preenchido nas respostas: o comentário respondido
    int LikeCount,
    bool LikedByMe);

public sealed record AddCommentRequest(
    [Required, MaxLength(SessionComment.TextMaxLength)] string Text,
    [Range(0, 10)] decimal? Score, // nota de juiz opcional junto do comentário (0 a 10, uma casa decimal)
    Guid? ParentId = null); // para responder um comentário

public sealed record EditCommentRequest([Required, MaxLength(SessionComment.TextMaxLength)] string Text);

public sealed record ScoreRequest([Range(0, 10)] decimal Score);

/// <summary>Resultado depois de dar/mudar a nota: a nova média (2 casas) e quantos juízes.</summary>
public sealed record ScoreSummaryDto(decimal? Average, int Count, decimal? MyScore);

public sealed record ReportRequest(ReportTarget TargetType, Guid TargetId, [Required, MaxLength(ContentReport.ReasonMaxLength)] string Reason);

public enum FriendshipState
{
    None,
    /// <summary>Eu pedi e estou esperando a resposta.</summary>
    PendingSent,
    /// <summary>A pessoa me pediu; eu posso aceitar ou recusar.</summary>
    PendingReceived,
    Friends
}

/// <summary>Como eu me relaciono com o dono de um perfil (para mostrar os botões certos).</summary>
public sealed record RelationshipDto(bool IsMe, bool Following, bool FollowsMe, FriendshipState Friendship, Guid? FriendRequestId);

public sealed record FriendRequestDto(Guid Id, SessionAuthorDto From, DateTime CreatedAtUtc);

public interface IFeedService
{
    Task<SessionPage> GetAsync(FeedTab tab, string? cursor, int pageSize, CancellationToken cancellationToken);
}

public interface IInteractionService
{
    Task LikeAsync(Guid sessionId, CancellationToken cancellationToken);
    Task UnlikeAsync(Guid sessionId, CancellationToken cancellationToken);
    Task<IReadOnlyList<CommentDto>> ListCommentsAsync(Guid sessionId, CancellationToken cancellationToken);
    Task<CommentDto> AddCommentAsync(Guid sessionId, AddCommentRequest request, CancellationToken cancellationToken);
    Task<CommentDto> EditCommentAsync(Guid commentId, EditCommentRequest request, CancellationToken cancellationToken);
    Task DeleteCommentAsync(Guid commentId, CancellationToken cancellationToken);
    Task LikeCommentAsync(Guid commentId, CancellationToken cancellationToken);
    Task UnlikeCommentAsync(Guid commentId, CancellationToken cancellationToken);
    Task<ScoreSummaryDto> SetScoreAsync(Guid sessionId, decimal score, CancellationToken cancellationToken);
    Task<ScoreSummaryDto> RemoveScoreAsync(Guid sessionId, CancellationToken cancellationToken);
    Task ReportAsync(ReportRequest request, CancellationToken cancellationToken);
}

public interface ISocialService
{
    Task<RelationshipDto> GetRelationshipAsync(string username, CancellationToken cancellationToken);
    Task<RelationshipDto> FollowAsync(string username, CancellationToken cancellationToken);
    Task<RelationshipDto> UnfollowAsync(string username, CancellationToken cancellationToken);
    Task<RelationshipDto> RequestFriendshipAsync(string username, CancellationToken cancellationToken);
    Task<RelationshipDto> RemoveFriendshipAsync(string username, CancellationToken cancellationToken);
    Task<IReadOnlyList<FriendRequestDto>> ListFriendRequestsAsync(CancellationToken cancellationToken);
    Task AcceptFriendRequestAsync(Guid requestId, CancellationToken cancellationToken);
    Task DeclineFriendRequestAsync(Guid requestId, CancellationToken cancellationToken);
}
