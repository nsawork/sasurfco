using Microsoft.EntityFrameworkCore;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Notifications;
using SurfCompany.Domain.Sessions;
using SurfCompany.Domain.Social;
using SurfCompany.Domain.Spots;
using SurfCompany.Domain.Users;

namespace SurfCompany.Application.Common.Interfaces;

/// <summary>
/// Contrato do banco visto pela Application. A implementação (Postgres) fica na Infrastructure,
/// então os casos de uso não sabem qual banco está por trás.
/// </summary>
public interface IAppDbContext
{
    DbSet<SurfSpot> SurfSpots { get; }
    DbSet<FavoriteSpot> FavoriteSpots { get; }
    DbSet<SpotForecastHour> SpotForecastHours { get; }
    DbSet<SpotWaterTemperature> SpotWaterTemperatures { get; }
    DbSet<WaveCalibrationSample> WaveCalibrationSamples { get; }
    DbSet<UserProfile> UserProfiles { get; }
    DbSet<RefreshToken> RefreshTokens { get; }
    DbSet<SurfSession> SurfSessions { get; }
    DbSet<SessionPhoto> SessionPhotos { get; }
    DbSet<SessionLike> SessionLikes { get; }
    DbSet<SessionComment> SessionComments { get; }
    DbSet<CommentLike> CommentLikes { get; }
    DbSet<SessionScore> SessionScores { get; }
    DbSet<ContentReport> ContentReports { get; }
    DbSet<Follow> Follows { get; }
    DbSet<Friendship> Friendships { get; }
    DbSet<Notification> Notifications { get; }
    DbSet<PushDevice> PushDevices { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
