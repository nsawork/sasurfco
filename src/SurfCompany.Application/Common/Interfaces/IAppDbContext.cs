using Microsoft.EntityFrameworkCore;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Application.Common.Interfaces;

/// <summary>
/// Contrato do banco visto pela Application. A implementação (SQL Server) fica na Infrastructure,
/// então os casos de uso não sabem qual banco está por trás.
/// </summary>
public interface IAppDbContext
{
    DbSet<SurfSpot> SurfSpots { get; }

    Task<int> SaveChangesAsync(CancellationToken cancellationToken = default);
}
