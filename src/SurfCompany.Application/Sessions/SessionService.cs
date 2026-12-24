using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Images;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Forecasts;
using SurfCompany.Domain.Common;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Sessions;
using SurfCompany.Domain.Social;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Application.Sessions;

public sealed class SessionService(
    IAppDbContext db,
    ICurrentUser currentUser,
    IImageStorage imageStorage,
    IForecastService forecasts,
    IWaveCalibrationService calibration,
    IAchievementService achievements,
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
        var unlockedBefore = await achievements.UnlockedIdsAsync(userId, cancellationToken);
        var details = new SessionDetails(request.StartedAtUtc, request.DurationMinutes, request.WaveHeightM, request.Caption, request.Visibility);
        var session = new SurfSession(userId, spot.Id, details, await ConditionsAtAsync(spot, UtcTime.Normalize(request.StartedAtUtc), cancellationToken), now);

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
        try
        {
            await achievements.GrantNewAsync(userId, session.Id, unlockedBefore, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // A sessão já está salva: falhar aqui só deixa de avisar a conquista (ela continua aparecendo no resumo).
            logger.LogWarning(ex, "Não foi possível avisar as conquistas da sessão {SessionId}", session.Id);
        }
        return await SessionQueries.GetVisibleAsync(db, session.Id, userId, cancellationToken);
    }

    public async Task<SessionDto> GetAsync(Guid id, CancellationToken cancellationToken)
    {
        var session = await SessionQueries.GetVisibleAsync(db, id, currentUser.UserId, cancellationToken);
        return currentUser.UserId is null ? SessionTeaser.ForVisitor(session, imageStorage) : session;
    }

    public async Task<SessionDto> UpdateAsync(Guid id, UpdateSessionRequest request, CancellationToken cancellationToken)
    {
        var session = await LoadOwnedAsync(id, cancellationToken);
        var previousHour = HourOf(session.StartedAtUtc);
        var details = new SessionDetails(request.StartedAtUtc, request.DurationMinutes, request.WaveHeightM, request.Caption, request.Visibility);
        session.Update(details, clock.GetUtcNow().UtcDateTime);
        if (HourOf(session.StartedAtUtc) != previousHour)
        {
            // Mudou a hora: o "mar naquela hora" passa a ser o da hora nova.
            var spot = await db.SurfSpots.AsNoTracking().SingleAsync(s => s.Id == session.SpotId, cancellationToken);
            session.ReplaceConditions(await ConditionsAtAsync(spot, session.StartedAtUtc, cancellationToken));
        }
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

    public async Task<SessionPage> ListByUserAsync(string username, string? cursor, int pageSize, CancellationToken cancellationToken,
        DateTime? fromUtc = null, DateTime? toUtc = null)
    {
        var ownerId = await FindUserIdAsync(username, cancellationToken);
        var viewerId = currentUser.UserId;
        var sessions = db.SurfSessions.Where(s => s.UserId == ownerId).VisibleTo(viewerId);
        if (fromUtc is { } from)
        {
            var start = UtcTime.Normalize(from);
            sessions = sessions.Where(s => s.StartedAtUtc >= start);
        }
        if (toUtc is { } to)
        {
            var end = UtcTime.Normalize(to);
            sessions = sessions.Where(s => s.StartedAtUtc < end);
        }
        var page = await SessionQueries.PageAsync(sessions, db, viewerId, cursor, pageSize, cancellationToken);
        return viewerId is null ? SessionTeaser.ForVisitor(page, imageStorage) : page;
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

    private static DateTime HourOf(DateTime utc) => new(utc.Year, utc.Month, utc.Day, utc.Hour, 0, 0, DateTimeKind.Utc);

    /// <summary>Horário de Brasília (UTC-3, sem horário de verão desde 2019): todos os picos são no Brasil.</summary>
    private static readonly TimeSpan BrazilOffset = TimeSpan.FromHours(-3);

    public async Task<SpotForecastDto> GetSeaDayAsync(Guid id, CancellationToken cancellationToken)
    {
        var session = await db.SurfSessions.AsNoTracking().Where(s => s.Id == id).VisibleTo(currentUser.UserId)
            .Join(db.SurfSpots, s => s.SpotId, spot => spot.Id, (s, spot) => new { s.StartedAtUtc, spot.Slug })
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Sessão", id);

        // Do 00:00 às 23:00 (hora de Brasília) do dia em que a sessão começou.
        var local = session.StartedAtUtc + BrazilOffset;
        var dayStartUtc = DateTime.SpecifyKind(local.Date - BrazilOffset, DateTimeKind.Utc);
        return await forecasts.GetSpotRangeAsync(session.Slug, dayStartUtc, dayStartUtc.AddHours(23), cancellationToken);
    }

    /// <summary>
    /// Copia a previsão da hora em que a sessão começou (do cache que o app já guarda), com o vento
    /// classificado para aquela praia e a energia calculada. Sem previsão guardada para aquela hora, fica null.
    /// </summary>
    private async Task<SessionConditions?> ConditionsAtAsync(SurfSpot spot, DateTime startedAtUtc, CancellationToken cancellationToken)
    {
        var hour = HourOf(startedAtUtc);
        var h = await db.SpotForecastHours.AsNoTracking()
            .SingleOrDefaultAsync(x => x.SpotId == spot.Id && x.TimeUtc == hour, cancellationToken);
        if (h is null) return null;
        var factor = await calibration.GetFactorAsync(spot.Id, cancellationToken); // mesma altura que o app mostra na praia

        return new SessionConditions(
            ForecastService.Scale(h.WaveHeightM, factor), h.WavePeriodS, h.WaveDirectionDeg,
            ForecastService.Scale(h.SwellHeightM, factor), h.SwellPeriodS, h.SwellDirectionDeg,
            h.WindSpeedKmh, h.WindDirectionDeg, WindRelation.Classify(h.WindDirectionDeg, spot.BeachFacingDeg),
            h.SeaLevelM is { } level ? Math.Round(level, 2) : null,
            WaveEnergy.JoulesPerSquareMeter(ForecastService.Scale(h.WaveHeightM, factor)));
    }
}

public static class SessionsModule
{
    public static IServiceCollection AddSessionsModule(this IServiceCollection services)
    {
        services.AddScoped<ISessionService, SessionService>();
        services.AddScoped<IAchievementService, AchievementService>();
        services.AddScoped<ISurfSummaryService, SurfSummaryService>();
        return services;
    }
}
