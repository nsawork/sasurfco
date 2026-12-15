using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Infrastructure.Persistence;

public sealed class AppDbContext(DbContextOptions<AppDbContext> options) : DbContext(options), IAppDbContext
{
    public DbSet<SurfSpot> SurfSpots => Set<SurfSpot>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        // Lê todas as classes IEntityTypeConfiguration<> desta camada (uma por entidade).
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(AppDbContext).Assembly);
    }
}
