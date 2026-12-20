using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Auth;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Infrastructure.Identity;
using SurfCompany.Infrastructure.Persistence;

namespace SurfCompany.Infrastructure.Auth;

/// <summary>
/// Apaga a conta e tudo o que a pessoa criou (LGPD: direito de ser esquecido).
/// As tabelas que apontam para o usuário com "NoAction" (curtidas, comentários, notas, quem ela segue de volta,
/// avisos...) não somem sozinhas, então saem aqui, à mão, antes do usuário. O resto sai em cascata no banco.
/// </summary>
public sealed class AccountDeletionService(
    UserManager<AppUser> users,
    AppDbContext db,
    IImageStorage imageStorage,
    ILogger<AccountDeletionService> logger) : IAccountDeletionService
{
    public async Task<AccountDataDto> GetSummaryAsync(Guid userId, CancellationToken cancellationToken) => new(
        await db.SurfSessions.CountAsync(s => s.UserId == userId, cancellationToken),
        await db.SessionPhotos.CountAsync(p => db.SurfSessions.Any(s => s.Id == p.SessionId && s.UserId == userId), cancellationToken),
        await db.SessionComments.CountAsync(c => c.UserId == userId, cancellationToken));

    public async Task DeleteAsync(Guid userId, DeleteAccountRequest request, CancellationToken cancellationToken)
    {
        var user = await users.FindByIdAsync(userId.ToString()) ?? throw new NotFoundException("Conta", userId);
        // Pede a senha de novo: um token roubado (ou o celular destravado na mão de outra pessoa) não basta.
        if (!await users.CheckPasswordAsync(user, request.Password))
            throw new ValidationException("password", "Senha incorreta.");

        // As fotos são lidas antes (depois do banco não dá mais para saber quais eram) e apagadas no fim.
        var storageIds = await db.SessionPhotos
            .Where(p => db.SurfSessions.Any(s => s.Id == p.SessionId && s.UserId == userId))
            .Select(p => p.StorageId).ToListAsync(cancellationToken);
        var avatar = await db.UserProfiles.Where(p => p.UserId == userId).Select(p => p.AvatarStorageId).SingleOrDefaultAsync(cancellationToken);
        if (avatar is not null) storageIds.Add(avatar);

        var strategy = db.Database.CreateExecutionStrategy();
        await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            // Comentários dela e as respostas de outras pessoas a eles (a resposta aponta para o comentário com "NoAction").
            var myComments = db.SessionComments.Where(c => c.UserId == userId).Select(c => c.Id);
            var repliesToMine = db.SessionComments.Where(c => c.ParentCommentId != null && myComments.Contains(c.ParentCommentId.Value)).Select(c => c.Id);

            await db.Notifications.Where(n => n.RecipientId == userId || n.ActorId == userId
                    || (n.CommentId != null && (myComments.Contains(n.CommentId.Value) || repliesToMine.Contains(n.CommentId.Value))))
                .ExecuteDeleteAsync(cancellationToken);
            await db.CommentLikes.Where(l => l.UserId == userId).ExecuteDeleteAsync(cancellationToken);
            await db.SessionComments.Where(c => c.ParentCommentId != null && myComments.Contains(c.ParentCommentId.Value)).ExecuteDeleteAsync(cancellationToken);
            await db.SessionComments.Where(c => c.UserId == userId).ExecuteDeleteAsync(cancellationToken);
            await db.SessionLikes.Where(l => l.UserId == userId).ExecuteDeleteAsync(cancellationToken);
            await db.SessionScores.Where(s => s.UserId == userId).ExecuteDeleteAsync(cancellationToken);
            await db.Follows.Where(f => f.FollowerId == userId || f.FolloweeId == userId).ExecuteDeleteAsync(cancellationToken);
            await db.Friendships.Where(f => f.RequesterId == userId || f.AddresseeId == userId).ExecuteDeleteAsync(cancellationToken);
            // Sessões: fotos, curtidas, comentários, notas e avisos delas saem em cascata.
            await db.SurfSessions.Where(s => s.UserId == userId).ExecuteDeleteAsync(cancellationToken);

            // Perfil, favoritas, refresh tokens e denúncias saem em cascata com o usuário.
            var result = await users.DeleteAsync(user);
            if (!result.Succeeded) throw new InvalidOperationException("Não foi possível apagar a conta: " + string.Join("; ", result.Errors.Select(e => e.Description)));

            await transaction.CommitAsync(cancellationToken);
        });

        logger.LogInformation("Conta {UserId} apagada a pedido do dono ({Photos} imagem(ns) para remover)", userId, storageIds.Count);
        // Depois que o banco confirmou; se o Cloudinary falhar, só fica um aviso no log (como ao apagar uma sessão).
        foreach (var storageId in storageIds) await imageStorage.DeleteAsync(storageId, CancellationToken.None);
    }
}
