using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Notifications;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Common;
using SurfCompany.Domain.Notifications;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Application.Social;

/// <summary>Curtidas, comentários, notas dos juízes e denúncias numa sessão.</summary>
public sealed class InteractionService(IAppDbContext db, ICurrentUser currentUser, TimeProvider clock) : IInteractionService
{
    /// <summary>Limite de comentários devolvidos de uma vez (proteção contra respostas gigantes).</summary>
    public const int MaxComments = 300;

    private DateTime Now => clock.GetUtcNow().UtcDateTime;

    public async Task LikeAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var ownerId = await EnsureVisibleAsync(sessionId, me, cancellationToken);
        if (await db.SessionLikes.AnyAsync(l => l.SessionId == sessionId && l.UserId == me, cancellationToken)) return;

        db.SessionLikes.Add(new SessionLike(sessionId, me));
        await db.NotifyAsync(ownerId, me, NotificationType.SessionLiked, Now, cancellationToken, sessionId);
        await SaveIgnoringDuplicateAsync(cancellationToken); // dois cliques ao mesmo tempo = continua 1 curtida
    }

    public async Task UnlikeAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        await db.SessionLikes.Where(l => l.SessionId == sessionId && l.UserId == me).ExecuteDeleteAsync(cancellationToken);
        await db.RemoveNotificationsAsync(me, NotificationType.SessionLiked, cancellationToken, sessionId);
    }

    public async Task<IReadOnlyList<CommentDto>> ListCommentsAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var viewer = currentUser.UserId;
        var ownerId = await EnsureVisibleAsync(sessionId, viewer, cancellationToken);
        return await CommentsQuery(sessionId, ownerId, viewer).Take(MaxComments).ToListAsync(cancellationToken);
    }

    public async Task<CommentDto> AddCommentAsync(Guid sessionId, AddCommentRequest request, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var ownerId = await EnsureVisibleAsync(sessionId, me, cancellationToken);

        Guid? parentId = null;
        Guid? repliedTo = null; // autor do comentário respondido
        if (request.ParentId is { } replyTo)
        {
            // Resposta: o comentário respondido tem que ser desta sessão. Responder uma resposta = responder o de cima.
            var parent = await db.SessionComments.Where(c => c.Id == replyTo && c.SessionId == sessionId)
                .Select(c => new { c.Id, c.ParentCommentId, c.UserId }).SingleOrDefaultAsync(cancellationToken)
                ?? throw new NotFoundException("Comentário", replyTo);
            parentId = parent.ParentCommentId ?? parent.Id;
            repliedTo = parent.UserId;
        }

        var comment = new SessionComment(sessionId, me, request.Text, Now, parentId);
        db.SessionComments.Add(comment);
        // Quem foi respondido recebe "respondeu seu comentário"; o dono da sessão recebe "comentou"
        // (uma vez só, se o respondido for o próprio dono).
        if (repliedTo is { } replied && replied != me)
            db.Notifications.Add(Notification.Social(replied, me, NotificationType.CommentReplied, Now, sessionId, comment.Id));
        if (ownerId != me && ownerId != repliedTo)
            db.Notifications.Add(Notification.Social(ownerId, me, NotificationType.SessionCommented, Now, sessionId, comment.Id));
        if (request.Score is { } score) await UpsertScoreAsync(sessionId, ownerId, me, score, cancellationToken);
        await db.SaveChangesAsync(cancellationToken);

        return await CommentsQuery(sessionId, ownerId, me, comment.Id).SingleAsync(cancellationToken);
    }

    public async Task<CommentDto> EditCommentAsync(Guid commentId, EditCommentRequest request, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var comment = await db.SessionComments.SingleOrDefaultAsync(c => c.Id == commentId, cancellationToken)
            ?? throw new NotFoundException("Comentário", commentId);
        if (!comment.IsOwnedBy(me)) throw new ForbiddenException("Só quem escreveu pode editar o comentário.");

        comment.Edit(request.Text, Now);
        await db.SaveChangesAsync(cancellationToken);

        var ownerId = await db.SurfSessions.Where(s => s.Id == comment.SessionId).Select(s => s.UserId).SingleAsync(cancellationToken);
        return await CommentsQuery(comment.SessionId, ownerId, me, commentId).SingleAsync(cancellationToken);
    }

    /// <summary>Apaga o comentário: quem escreveu ou o dono da sessão (para moderar o próprio post).</summary>
    public async Task DeleteCommentAsync(Guid commentId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var comment = await db.SessionComments.SingleOrDefaultAsync(c => c.Id == commentId, cancellationToken)
            ?? throw new NotFoundException("Comentário", commentId);
        var sessionOwner = await db.SurfSessions.Where(s => s.Id == comment.SessionId).Select(s => s.UserId).SingleAsync(cancellationToken);
        if (!comment.IsOwnedBy(me) && sessionOwner != me) throw new ForbiddenException("Você não pode apagar este comentário.");

        // As respostas saem junto (as curtidas dos comentários saem em cascata no banco), e os avisos de todos eles.
        await db.Notifications.Where(n => n.CommentId == commentId
                || db.SessionComments.Any(c => c.ParentCommentId == commentId && c.Id == n.CommentId))
            .ExecuteDeleteAsync(cancellationToken);
        await db.SessionComments.Where(c => c.ParentCommentId == commentId).ExecuteDeleteAsync(cancellationToken);
        db.SessionComments.Remove(comment);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task LikeCommentAsync(Guid commentId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var (sessionId, authorId) = await EnsureCommentVisibleAsync(commentId, me, cancellationToken);
        if (await db.CommentLikes.AnyAsync(l => l.CommentId == commentId && l.UserId == me, cancellationToken)) return;

        db.CommentLikes.Add(new CommentLike(commentId, me));
        await db.NotifyAsync(authorId, me, NotificationType.CommentLiked, Now, cancellationToken, sessionId, commentId);
        await SaveIgnoringDuplicateAsync(cancellationToken); // dois cliques ao mesmo tempo = continua 1 curtida
    }

    public async Task UnlikeCommentAsync(Guid commentId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        await db.CommentLikes.Where(l => l.CommentId == commentId && l.UserId == me).ExecuteDeleteAsync(cancellationToken);
        await db.RemoveNotificationsAsync(me, NotificationType.CommentLiked, cancellationToken, commentId: commentId);
    }

    public async Task<ScoreSummaryDto> SetScoreAsync(Guid sessionId, decimal score, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var ownerId = await EnsureVisibleAsync(sessionId, me, cancellationToken);
        await UpsertScoreAsync(sessionId, ownerId, me, score, cancellationToken);
        await SaveIgnoringDuplicateAsync(cancellationToken);
        return await SummaryAsync(sessionId, me, cancellationToken);
    }

    public async Task<ScoreSummaryDto> RemoveScoreAsync(Guid sessionId, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        await db.SessionScores.Where(s => s.SessionId == sessionId && s.UserId == me).ExecuteDeleteAsync(cancellationToken);
        await db.RemoveNotificationsAsync(me, NotificationType.SessionScored, cancellationToken, sessionId);
        return await SummaryAsync(sessionId, me, cancellationToken);
    }

    /// <summary>Denúncia: repetir a mesma denúncia não dá erro nem duplica.</summary>
    public async Task ReportAsync(ReportRequest request, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var sessionId = request.TargetType == ReportTarget.Session
            ? request.TargetId
            : await db.SessionComments.Where(c => c.Id == request.TargetId).Select(c => (Guid?)c.SessionId).SingleOrDefaultAsync(cancellationToken)
                ?? throw new NotFoundException("Comentário", request.TargetId);
        await EnsureVisibleAsync(sessionId, me, cancellationToken);

        if (await db.ContentReports.AnyAsync(
                r => r.ReporterId == me && r.TargetType == request.TargetType && r.TargetId == request.TargetId, cancellationToken))
            return;

        db.ContentReports.Add(new ContentReport(me, request.TargetType, request.TargetId, request.Reason));
        await SaveIgnoringDuplicateAsync(cancellationToken);
    }

    /// <summary>A sessão existe e quem pede pode vê-la? Devolve o id do dono. (Sessão privada de outro = 404.)</summary>
    private async Task<Guid> EnsureVisibleAsync(Guid sessionId, Guid? viewer, CancellationToken cancellationToken) =>
        await db.SurfSessions.Where(s => s.Id == sessionId).VisibleTo(viewer).Select(s => (Guid?)s.UserId).SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Sessão", sessionId);

    /// <summary>O comentário existe e a sessão dele é visível para quem pede? (senão 404) Devolve a sessão e o autor.</summary>
    private async Task<(Guid SessionId, Guid AuthorId)> EnsureCommentVisibleAsync(Guid commentId, Guid viewer, CancellationToken cancellationToken)
    {
        var comment = await db.SessionComments.Where(c => c.Id == commentId).Select(c => new { c.SessionId, c.UserId }).SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Comentário", commentId);
        await EnsureVisibleAsync(comment.SessionId, viewer, cancellationToken);
        return (comment.SessionId, comment.UserId);
    }

    private async Task UpsertScoreAsync(Guid sessionId, Guid ownerId, Guid me, decimal score, CancellationToken cancellationToken)
    {
        if (ownerId == me) throw new DomainException("Você não pode dar nota para a sua própria sessão.");
        var existing = await db.SessionScores.SingleOrDefaultAsync(s => s.SessionId == sessionId && s.UserId == me, cancellationToken);
        if (existing is null) db.SessionScores.Add(new SessionScore(sessionId, me, score));
        else existing.Change(score, Now);
        await db.NotifyScoreAsync(ownerId, me, sessionId, score, Now, cancellationToken);
    }

    private async Task<ScoreSummaryDto> SummaryAsync(Guid sessionId, Guid me, CancellationToken cancellationToken)
    {
        var scores = db.SessionScores.Where(s => s.SessionId == sessionId);
        var average = await scores.AverageAsync(s => (decimal?)s.Score, cancellationToken);
        return new ScoreSummaryDto(
            average is { } avg ? decimal.Round(avg, 2, MidpointRounding.AwayFromZero) : null,
            await scores.CountAsync(cancellationToken),
            await scores.Where(s => s.UserId == me).Select(s => (decimal?)s.Score).FirstOrDefaultAsync(cancellationToken));
    }

    /// <summary>
    /// Comentários já no formato da tela. O filtro por um comentário específico vem ANTES de montar o DTO:
    /// depois de montado, o EF não consegue mais transformar o filtro em SQL.
    /// </summary>
    private IQueryable<CommentDto> CommentsQuery(Guid sessionId, Guid sessionOwnerId, Guid? viewer, Guid? onlyCommentId = null) =>
        from c in db.SessionComments.AsNoTracking()
        where c.SessionId == sessionId && (onlyCommentId == null || c.Id == onlyCommentId)
        join author in db.UserProfiles on c.UserId equals author.UserId
        orderby c.CreatedAtUtc
        select new CommentDto(
            c.Id,
            new SessionAuthorDto(author.Username, author.DisplayName, author.AvatarUrl),
            c.Text,
            c.CreatedAtUtc,
            c.UpdatedAtUtc,
            db.SessionScores.Where(s => s.SessionId == sessionId && s.UserId == c.UserId).Select(s => (decimal?)s.Score).FirstOrDefault(),
            c.UserId == viewer,
            c.UserId == viewer || sessionOwnerId == viewer,
            c.ParentCommentId,
            db.CommentLikes.Count(l => l.CommentId == c.Id),
            viewer != null && db.CommentLikes.Any(l => l.CommentId == c.Id && l.UserId == viewer));

    /// <summary>
    /// Salva; se outro pedido igual (mesma curtida/nota/denúncia) entrou no meio, o índice único do banco
    /// recusa a duplicata e a gente só ignora: o resultado final é o mesmo.
    /// </summary>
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
