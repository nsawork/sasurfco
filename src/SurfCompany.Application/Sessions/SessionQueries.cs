using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Application.Sessions;

/// <summary>
/// Consultas de sessão usadas pelo perfil, pelo detalhe e pelo feed: quem pode ver, como virar DTO
/// e como paginar. Tudo vira UMA consulta SQL (contagens e médias calculadas no banco).
/// </summary>
public static class SessionQueries
{
    public const int DefaultPageSize = 10;
    public const int MaxPageSize = 30;

    /// <summary>Quantos comentários vêm junto da sessão (os mais recentes), para o feed ir trocando.</summary>
    public const int RecentCommentsCount = 5;

    /// <summary>Públicas para todos; as privadas só para o dono.</summary>
    public static IQueryable<SurfSession> VisibleTo(this IQueryable<SurfSession> sessions, Guid? viewerId) =>
        sessions.Where(s => s.Visibility == SessionVisibility.Public || s.UserId == viewerId);

    /// <summary>Linha intermediária: o DTO + o número da sessão (para ordenar e montar o marcador da próxima página).</summary>
    private sealed class Row
    {
        public long Sequence { get; init; }
        public SessionDto Dto { get; init; } = null!;
    }

    private static IQueryable<Row> ToRows(IQueryable<SurfSession> sessions, IAppDbContext db, Guid? viewerId) =>
        from s in sessions
        join author in db.UserProfiles on s.UserId equals author.UserId
        join spot in db.SurfSpots on s.SpotId equals spot.Id
        select new Row
        {
            Sequence = s.Sequence,
            Dto = new SessionDto(
                s.Id,
                new SessionAuthorDto(author.Username, author.DisplayName, author.AvatarUrl),
                new SessionSpotDto(spot.Slug, spot.Name, spot.Region),
                s.StartedAtUtc,
                s.DurationMinutes,
                s.WaveHeightM,
                s.Caption,
                s.Visibility,
                s.CreatedAtUtc,
                s.UpdatedAtUtc,
                s.Photos.OrderBy(p => p.Order).Select(p => p.Url).ToList(),
                s.Conditions,
                db.SessionLikes.Count(l => l.SessionId == s.Id),
                db.SessionComments.Count(c => c.SessionId == s.Id),
                viewerId != null && db.SessionLikes.Any(l => l.SessionId == s.Id && l.UserId == viewerId),
                db.SessionScores.Where(x => x.SessionId == s.Id).Average(x => (decimal?)x.Score),
                db.SessionScores.Count(x => x.SessionId == s.Id),
                db.SessionScores.Where(x => x.SessionId == s.Id && x.UserId == viewerId).Select(x => (decimal?)x.Score).FirstOrDefault(),
                s.UserId == viewerId,
                (from c in db.SessionComments
                 join u in db.UserProfiles on c.UserId equals u.UserId
                 where c.SessionId == s.Id
                 orderby c.CreatedAtUtc descending
                 select new CommentPreviewDto(new SessionAuthorDto(u.Username, u.DisplayName, u.AvatarUrl), c.Text))
                .Take(RecentCommentsCount)
                .ToList(),
                false)
        };

    /// <summary>Uma sessão pelo id, se quem está vendo pode vê-la; senão 404.</summary>
    public static async Task<SessionDto> GetVisibleAsync(IAppDbContext db, Guid id, Guid? viewerId, CancellationToken cancellationToken)
    {
        var row = await ToRows(db.SurfSessions.AsNoTracking().Where(s => s.Id == id).VisibleTo(viewerId), db, viewerId)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Sessão", id);
        return Finish(row.Dto);
    }

    /// <summary>
    /// Uma página, das mais novas para as mais antigas. O marcador (cursor) é o número da última sessão
    /// entregue: a próxima página traz só as de número menor. Nunca repete nem pula, mesmo com posts novos chegando.
    /// </summary>
    public static async Task<SessionPage> PageAsync(
        IQueryable<SurfSession> sessions, IAppDbContext db, Guid? viewerId, string? cursor, int pageSize, CancellationToken cancellationToken)
    {
        pageSize = Math.Clamp(pageSize, 1, MaxPageSize);
        if (!string.IsNullOrWhiteSpace(cursor))
        {
            if (!long.TryParse(cursor, out var before) || before <= 0) throw new ValidationException("cursor", "Marcador de página inválido.");
            sessions = sessions.Where(s => s.Sequence < before);
        }

        var rows = await ToRows(sessions.AsNoTracking(), db, viewerId)
            .OrderByDescending(r => r.Sequence)
            .Take(pageSize + 1) // um a mais só para saber se existe próxima página
            .ToListAsync(cancellationToken);

        var page = rows.Take(pageSize).ToList();
        var next = rows.Count > pageSize ? page[^1].Sequence.ToString() : null;
        return new SessionPage(page.Select(r => Finish(r.Dto)).ToList(), next);
    }

    /// <summary>Média dos juízes com 2 casas (ex.: 6,77), como no placar de um campeonato.</summary>
    private static SessionDto Finish(SessionDto dto) =>
        dto with { ScoreAverage = dto.ScoreAverage is { } avg ? decimal.Round(avg, 2, MidpointRounding.AwayFromZero) : null };
}
