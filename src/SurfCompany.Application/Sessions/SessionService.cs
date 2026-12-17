using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Images;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Sessions;
using SurfCompany.Domain.Social;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Application.Sessions;

public sealed class SessionService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IImageStorage imageStorage,
    TimeProvider clock,
    ILogger<SessionService> logger) : ISessionService
{
    private const string PhotoFolder = "surfcompany/sessions";

    public async Task<SessionDto> CreateAsync(CreateSessionRequest request, IReadOnlyList<PhotoUpload> photos, CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();

        // 1) Tudo que pode dar errado sem custo vem antes do envio das fotos.
        if (photos.Count > SurfSession.MaxPhotos)
            throw new ValidationException("photos", $"Envie no máximo {SurfSession.MaxPhotos} fotos.");
        foreach (var photo in photos)
            await ImageValidator.ValidateAsync(photo.Content, photo.Length, cancellationToken);
        if (photos.Count > 0 && !imageStorage.IsConfigured)
            throw new ServiceUnavailableException("O envio de fotos ainda não está configurado no servidor.");

        var spot = await FindSpotAsync(request.SpotSlug, cancellationToken);
        var now = clock.GetUtcNow().UtcDateTime;
        var details = new SessionDetails(request.StartedAtUtc, request.DurationMinutes, request.WaveHeightM, request.Caption, request.Visibility);
        var session = new SurfSession(userId, spot.Id, details, await ConditionsAtAsync(spot, request.StartedAtUtc, cancellationToken), now);

        // 2) Envia as fotos. Se algo falhar depois, apaga o que já subiu (para não sobrar foto órfã no Cloudinary).
        var uploaded = new List<string>();
        try
        {
            foreach (var photo in photos)
            {
                var stored = await imageStorage.UploadAsync(photo.Content, "session", PhotoFolder, cancellationToken);
                uploaded.Add(stored.StorageId);
                session.AddPhoto(stored.Url, stored.StorageId);
            }
            db.SurfSessions.Add(session);
            await db.SaveChangesAsync(cancellationToken);
        }
        catch
        {
            foreach (var storageId in uploaded) await imageStorage.DeleteAsync(storageId, CancellationToken.None);
            throw;
        }

        logger.LogInformation("Sessão {SessionId} criada com {Photos} foto(s)", session.Id, uploaded.Count);
        return await SessionQueries.GetVisibleAsync(db, session.Id, userId, cancellationToken);
    }

    public Task<SessionDto> GetAsync(Guid id, CancellationToken cancellationToken) =>
        SessionQueries.GetVisibleAsync(db, id, currentUser.UserId, cancellationToken);

    public async Task<SessionDto> UpdateAsync(Guid id, UpdateSessionRequest request, CancellationToken cancellationToken)
    {
        var session = await LoadOwnedAsync(id, cancellationToken);
        var details = new SessionDetails(request.StartedAtUtc, request.DurationMinutes, request.WaveHeightM, request.Caption, request.Visibility);
        session.Update(details, clock.GetUtcNow().UtcDateTime);
        await db.SaveChangesAsync(cancellationToken);
        return await SessionQueries.GetVisibleAsync(db, id, session.UserId, cancellationToken);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var session = await LoadOwnedAsync(id, cancellationToken);
        var storageIds = session.Photos.Select(p => p.StorageId).ToList();

        db.SurfSessions.Remove(session); // curtidas, comentários, notas e fotos saem junto (cascata)
        await db.SaveChangesAsync(cancellationToken);

        // As fotos no Cloudinary são apagadas depois que o banco confirmou (se falhar, só fica um aviso no log).
        foreach (var storageId in storageIds) await imageStorage.DeleteAsync(storageId, CancellationToken.None);
    }

    public async Task<SessionPage> ListByUserAsync(string username, string? cursor, int pageSize, CancellationToken cancellationToken)
    {
        var ownerId = await FindUserIdAsync(username, cancellationToken);
        var viewerId = currentUser.UserId;
        var sessions = db.SurfSessions.Where(s => s.UserId == ownerId).VisibleTo(viewerId);
        return await SessionQueries.PageAsync(sessions, db, viewerId, cursor, pageSize, cancellationToken);
    }

    public async Task<UserStatsDto> GetStatsAsync(string username, CancellationToken cancellationToken)
    {
        var userId = await FindUserIdAsync(username, cancellationToken);
        var visible = db.SurfSessions.Where(s => s.UserId == userId).VisibleTo(currentUser.UserId);

        return new UserStatsDto(
            Sessions: await visible.CountAsync(cancellationToken),
            SpotsVisited: await visible.Select(s => s.SpotId).Distinct().CountAsync(cancellationToken),
            Followers: await db.Follows.CountAsync(f => f.FolloweeId == userId, cancellationToken),
            Following: await db.Follows.CountAsync(f => f.FollowerId == userId, cancellationToken),
            Friends: await db.Friendships.CountAsync(
                f => f.Status == FriendshipStatus.Accepted && (f.RequesterId == userId || f.AddresseeId == userId), cancellationToken));
    }

    /// <summary>
    /// Carrega a sessão para editar/apagar. Sessão privada de outra pessoa responde 404 (nem revela que existe);
    /// sessão pública de outra pessoa responde 403.
    /// </summary>
    private async Task<SurfSession> LoadOwnedAsync(Guid id, CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        var session = await db.SurfSessions.Include(s => s.Photos).SingleOrDefaultAsync(s => s.Id == id, cancellationToken);
        if (session is null || (!session.IsOwnedBy(userId) && session.Visibility == SessionVisibility.Private))
            throw new NotFoundException("Sessão", id);
        if (!session.IsOwnedBy(userId)) throw new ForbiddenException("Só quem publicou pode mudar esta sessão.");
        return session;
    }

    private async Task<SurfSpot> FindSpotAsync(string slug, CancellationToken cancellationToken)
    {
        var normalized = slug.Trim().ToLowerInvariant();
        return await db.SurfSpots.AsNoTracking().SingleOrDefaultAsync(s => s.Slug == normalized, cancellationToken)
            ?? throw new NotFoundException("Pico", slug);
    }

    private async Task<Guid> FindUserIdAsync(string username, CancellationToken cancellationToken)
    {
        var normalized = username.Trim().TrimStart('@').ToLowerInvariant();
        return await db.UserProfiles.Where(p => p.Username == normalized).Select(p => (Guid?)p.UserId).SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Perfil", username);
    }

    /// <summary>
    /// Copia a previsão da hora em que a sessão começou (do cache que o app já guarda), com o vento
    /// classificado para aquela praia e a energia calculada. Sem previsão guardada para aquela hora, fica null.
    /// </summary>
    private async Task<SessionConditions?> ConditionsAtAsync(SurfSpot spot, DateTime startedAtUtc, CancellationToken cancellationToken)
    {
        var started = DateTime.SpecifyKind(startedAtUtc, DateTimeKind.Utc);
        var hour = new DateTime(started.Year, started.Month, started.Day, started.Hour, 0, 0, DateTimeKind.Utc);
        var h = await db.SpotForecastHours.AsNoTracking()
            .SingleOrDefaultAsync(x => x.SpotId == spot.Id && x.TimeUtc == hour, cancellationToken);
        if (h is null) return null;

        return new SessionConditions(
            h.WaveHeightM, h.WavePeriodS, h.WaveDirectionDeg,
            h.SwellHeightM, h.SwellPeriodS, h.SwellDirectionDeg,
            h.WindSpeedKmh, h.WindDirectionDeg, WindRelation.Classify(h.WindDirectionDeg, spot.BeachFacingDeg),
            h.SeaLevelM is { } level ? Math.Round(level, 2) : null,
            WaveEnergy.JoulesPerSquareMeter(h.WaveHeightM));
    }
}

public static class SessionsModule
{
    public static IServiceCollection AddSessionsModule(this IServiceCollection services)
    {
        services.AddScoped<ISessionService, SessionService>();
        return services;
    }
}
