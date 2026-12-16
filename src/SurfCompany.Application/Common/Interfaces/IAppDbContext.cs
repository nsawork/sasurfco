using Microsoft.EntityFrameworkCore;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Spots;
using SurfCompany.Domain.Users;

namespace SurfCompany.Application.Common.Interfaces;

/// <summary>
/// Contrato do banco visto pela Application. A implementação (SQL Server) fica na Infrastructure,
/// então os casos de uso não sabem qual banco está por trás.
/// </summary>
public interface IAppDbContext
{
    DbSet<SurfSpot> SurfSpots { get; }
    DbSet<FavoriteSpot> FavoriteSpots { get; }
    DbSet<SpotForecastHour> SpotForecastHours { get; }
    DbSet<UserProfile> UserProfiles { get; }
    DbSet<RefreshToken> RefreshTokens { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
