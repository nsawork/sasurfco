using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Forecasts;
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
    public DbSet<UserProfile> UserProfiles => Set<UserProfile>();
    public DbSet<RefreshToken> RefreshTokens => Set<RefreshToken>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        // Lê todas as classes IEntityTypeConfiguration<> desta camada (uma por entidade).
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
