using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Application.Social;

/// <summary>
/// O feed é só uma consulta sobre as sessões públicas (nenhuma tabela de "posts" duplicando dados):
/// Explore = de todo mundo; Seguindo = de quem você segue (e as suas).
/// </summary>
public sealed class FeedService(IAppDbContext db, ICurrentUser currentUser, IImageStorage images) : IFeedService
{
    public async Task<SessionPage> GetAsync(FeedTab tab, string? cursor, int pageSize, CancellationToken cancellationToken)
    {
        var sessions = db.SurfSessions.Where(s => s.Visibility == SessionVisibility.Public);

        if (tab == FeedTab.Following)
        {
            var me = currentUser.RequireUserId(); // a aba Seguindo precisa de login
            var followees = db.Follows.Where(f => f.FollowerId == me).Select(f => f.FolloweeId);
            sessions = sessions.Where(s => s.UserId == me || followees.Contains(s.UserId));
        }

        var page = await SessionQueries.PageAsync(sessions, db, currentUser.UserId, cursor, pageSize, cancellationToken);
        // Sem conta: as postagens vêm com cadeado (fotos só borradas, sem legenda nem comentários).
        return currentUser.UserId is null ? SessionTeaser.ForVisitor(page, images) : page;
    }
}
