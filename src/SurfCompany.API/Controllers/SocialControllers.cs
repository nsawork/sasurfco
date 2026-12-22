using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SurfCompany.API.Auth;
using SurfCompany.Application.Sessions;
using SurfCompany.Application.Social;

namespace SurfCompany.API.Controllers;

[ApiController]
public sealed class FeedController(IFeedService feed) : ControllerBase
{
    /// <summary>Feed: tab=explore (todas as sessões públicas) ou tab=following (só de quem você segue; exige login).</summary>
    [HttpGet("api/feed")]
    [ProducesResponseType<SessionPage>(StatusCodes.Status200OK)]
    public Task<SessionPage> Get([FromQuery] FeedTab tab = FeedTab.Explore, [FromQuery] string? cursor = null,
        [FromQuery] int pageSize = SessionQueries.DefaultPageSize, CancellationToken cancellationToken = default) =>
        feed.GetAsync(tab, cursor, pageSize, cancellationToken);
}

/// <summary>Curtidas, comentários, notas dos juízes e denúncias.</summary>
[ApiController]
public sealed class InteractionsController(IInteractionService interactions) : ControllerBase
{
    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPut("api/sessions/{id:guid}/like")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Like(Guid id, CancellationToken cancellationToken)
    {
        await interactions.LikeAsync(id, cancellationToken);
        return NoContent();
    }

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpDelete("api/sessions/{id:guid}/like")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Unlike(Guid id, CancellationToken cancellationToken)
    {
        await interactions.UnlikeAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Comentários de uma sessão. Só com login: para o visitante a postagem vem com cadeado.</summary>
    [Authorize]
    [HttpGet("api/sessions/{id:guid}/comments")]
    [ProducesResponseType<IReadOnlyList<CommentDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<CommentDto>> Comments(Guid id, CancellationToken cancellationToken) =>
        interactions.ListCommentsAsync(id, cancellationToken);

    /// <summary>Comenta (e, se quiser, dá a nota de juiz junto).</summary>
    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPost("api/sessions/{id:guid}/comments")]
    [ProducesResponseType<CommentDto>(StatusCodes.Status201Created)]
    public async Task<ActionResult<CommentDto>> AddComment(Guid id, AddCommentRequest request, CancellationToken cancellationToken)
    {
        var comment = await interactions.AddCommentAsync(id, request, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, comment);
    }

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPut("api/comments/{id:guid}")]
    [ProducesResponseType<CommentDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public Task<CommentDto> EditComment(Guid id, EditCommentRequest request, CancellationToken cancellationToken) =>
        interactions.EditCommentAsync(id, request, cancellationToken);

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpDelete("api/comments/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> DeleteComment(Guid id, CancellationToken cancellationToken)
    {
        await interactions.DeleteCommentAsync(id, cancellationToken);
        return NoContent();
    }

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPut("api/comments/{id:guid}/like")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> LikeComment(Guid id, CancellationToken cancellationToken)
    {
        await interactions.LikeCommentAsync(id, cancellationToken);
        return NoContent();
    }

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpDelete("api/comments/{id:guid}/like")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> UnlikeComment(Guid id, CancellationToken cancellationToken)
    {
        await interactions.UnlikeCommentAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Dá ou muda a nota de juiz (0 a 10, uma casa decimal). Devolve a nova média.</summary>
    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPut("api/sessions/{id:guid}/score")]
    [ProducesResponseType<ScoreSummaryDto>(StatusCodes.Status200OK)]
    public Task<ScoreSummaryDto> SetScore(Guid id, ScoreRequest request, CancellationToken cancellationToken) =>
        interactions.SetScoreAsync(id, request.Score, cancellationToken);

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpDelete("api/sessions/{id:guid}/score")]
    [ProducesResponseType<ScoreSummaryDto>(StatusCodes.Status200OK)]
    public Task<ScoreSummaryDto> RemoveScore(Guid id, CancellationToken cancellationToken) =>
        interactions.RemoveScoreAsync(id, cancellationToken);

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPost("api/reports")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Report(ReportRequest request, CancellationToken cancellationToken)
    {
        await interactions.ReportAsync(request, cancellationToken);
        return NoContent();
    }
}

/// <summary>Seguir e amizade.</summary>
[ApiController]
public sealed class SocialController(ISocialService social) : ControllerBase
{
    /// <summary>Como eu me relaciono com essa pessoa (para o perfil mostrar os botões certos).</summary>
    [HttpGet("api/users/{username}/relationship")]
    [ProducesResponseType<RelationshipDto>(StatusCodes.Status200OK)]
    public Task<RelationshipDto> Relationship(string username, CancellationToken cancellationToken) =>
        social.GetRelationshipAsync(username, cancellationToken);

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPut("api/users/{username}/follow")]
    [ProducesResponseType<RelationshipDto>(StatusCodes.Status200OK)]
    public Task<RelationshipDto> Follow(string username, CancellationToken cancellationToken) =>
        social.FollowAsync(username, cancellationToken);

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpDelete("api/users/{username}/follow")]
    [ProducesResponseType<RelationshipDto>(StatusCodes.Status200OK)]
    public Task<RelationshipDto> Unfollow(string username, CancellationToken cancellationToken) =>
        social.UnfollowAsync(username, cancellationToken);

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPost("api/users/{username}/friend-request")]
    [ProducesResponseType<RelationshipDto>(StatusCodes.Status200OK)]
    public Task<RelationshipDto> RequestFriendship(string username, CancellationToken cancellationToken) =>
        social.RequestFriendshipAsync(username, cancellationToken);

    /// <summary>Desfaz a amizade / cancela o pedido enviado / recusa o recebido.</summary>
    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpDelete("api/users/{username}/friend")]
    [ProducesResponseType<RelationshipDto>(StatusCodes.Status200OK)]
    public Task<RelationshipDto> RemoveFriendship(string username, CancellationToken cancellationToken) =>
        social.RemoveFriendshipAsync(username, cancellationToken);

    [Authorize]
    [HttpGet("api/me/friend-requests")]
    [ProducesResponseType<IReadOnlyList<FriendRequestDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<FriendRequestDto>> FriendRequests(CancellationToken cancellationToken) =>
        social.ListFriendRequestsAsync(cancellationToken);

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPost("api/friend-requests/{id:guid}/accept")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Accept(Guid id, CancellationToken cancellationToken)
    {
        await social.AcceptFriendRequestAsync(id, cancellationToken);
        return NoContent();
    }

    [Authorize, EnableRateLimiting(RateLimitPolicies.Social)]
    [HttpPost("api/friend-requests/{id:guid}/decline")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Decline(Guid id, CancellationToken cancellationToken)
    {
        await social.DeclineFriendRequestAsync(id, cancellationToken);
        return NoContent();
    }
}
