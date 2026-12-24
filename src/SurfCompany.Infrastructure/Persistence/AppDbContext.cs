using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Notifications;
using SurfCompany.Domain.Sessions;
using SurfCompany.Domain.Social;
using SurfCompany.Domain.Spots;
using SurfCompany.Domain.Users;
using SurfCompany.Infrastructure.Identity;

namespace SurfCompany.Infrastructure.Persistence;

/// <summary>
/// Banco da aplicação. Herda as tabelas do Identity (AspNetUsers etc.) e adiciona as nossas.
/// </summary>
public sealed class AppDbContext(DbContextOptions<AppDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options), IAppDbContext
{
    public DbSet<SurfSpot> SurfSpots => Set<SurfSpot>();
    public DbSet<FavoriteSpot> FavoriteSpots => Set<FavoriteSpot>();
    public DbSet<SpotForecastHour> SpotForecastHours => Set<SpotForecastHour>();
    public DbSet<SpotWaterTemperature> SpotWaterTemperatures => Set<SpotWaterTemperature>();
    public DbSet<WaveCalibrationSample> WaveCalibrationSamples => Set<WaveCalibrationSample>();
    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();
    public DbSet<SurfSession> SurfSessions => Set<SurfSession>();
    public DbSet<SessionPhoto> SessionPhotos => Set<SessionPhoto>();
    public DbSet<SessionLike> SessionLikes => Set<SessionLike>();
    public DbSet<SessionComment> SessionComments => Set<SessionComment>();
    public DbSet<CommentLike> CommentLikes => Set<CommentLike>();
    public DbSet<SessionScore> SessionScores => Set<SessionScore>();
    public DbSet<ContentReport> ContentReports => Set<ContentReport>();
    public DbSet<Follow> Follows => Set<Follow>();
    public DbSet<Friendship> Friendships => Set<Friendship>();
    public DbSet<Notification> Notifications => Set<Notification>();
    public DbSet<PushDevice> PushDevices => Set<PushDevice>();

    /// <summary>
    /// Todas as datas são guardadas em UTC. Ao ler, o banco não sabe o fuso; aqui elas voltam marcadas como UTC,
    /// e o JSON sai com "Z" (sem isso o navegador lê como hora local e erra em 3 h).
    /// </summary>
    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<DateTime>().HaveConversion<UtcDateTimeConverter>();
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Lê todas as classes IEntityTypeConfiguration<> desta camada (uma por entidade).
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
