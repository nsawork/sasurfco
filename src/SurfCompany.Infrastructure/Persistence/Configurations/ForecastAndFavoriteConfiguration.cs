using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Spots;
using SurfCompany.Infrastructure.Identity;

namespace SurfCompany.Infrastructure.Persistence.Configurations;

/// <summary>Temperatura da água por satélite: no máximo uma linha por pico.</summary>
public sealed class SpotWaterTemperatureConfiguration : IEntityTypeConfiguration<SpotWaterTemperature>
{
    public void Configure(EntityTypeBuilder<SpotWaterTemperature> builder)
    {
        builder.ToTable("SpotWaterTemperatures");
        builder.HasKey(w => w.Id);
        builder.HasIndex(w => w.SpotId).IsUnique();
        builder.HasOne<SurfSpot>().WithMany().HasForeignKey(w => w.SpotId).OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class SpotForecastHourConfiguration : IEntityTypeConfiguration<SpotForecastHour>
{
    public void Configure(EntityTypeBuilder<SpotForecastHour> builder)
    {
        builder.ToTable("SpotForecastHours");
        builder.HasKey(h => h.Id);
        builder.Property(h => h.Source).HasMaxLength(SpotForecastHour.SourceMaxLength).IsRequired();

        // Uma linha por pico e hora; o índice também deixa rápidas as buscas "pico X entre tal e tal hora".
        builder.HasIndex(h => new { h.SpotId, h.TimeUtc }).IsUnique();

        builder.HasOne<SurfSpot>()
            .WithMany()
            .HasForeignKey(h => h.SpotId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}

public sealed class FavoriteSpotConfiguration : IEntityTypeConfiguration<FavoriteSpot>
{
    public void Configure(EntityTypeBuilder<FavoriteSpot> builder)
    {
        builder.ToTable("FavoriteSpots");
        builder.HasKey(f => f.Id);

        // Cada pessoa favorita um pico no máximo uma vez: garantido pelo banco.
        builder.HasIndex(f => new { f.UserId, f.SpotId }).IsUnique();

        builder.HasOne<AppUser>().WithMany().HasForeignKey(f => f.UserId).OnDelete(DeleteBehavior.Cascade);
        builder.HasOne<SurfSpot>().WithMany().HasForeignKey(f => f.SpotId).OnDelete(DeleteBehavior.Cascade);
    }
}
