using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Infrastructure.Persistence.Configurations;

public sealed class SurfSpotConfiguration : IEntityTypeConfiguration<SurfSpot>
{
    public void Configure(EntityTypeBuilder<SurfSpot> builder)
    {
        builder.ToTable("SurfSpots");
        builder.HasKey(s => s.Id);

        builder.Property(s => s.Name).HasMaxLength(SurfSpot.NameMaxLength).IsRequired();
        builder.Property(s => s.Slug).HasMaxLength(SurfSpot.SlugMaxLength).IsRequired();
        builder.Property(s => s.Region).HasMaxLength(SurfSpot.RegionMaxLength).IsRequired();
        builder.Property(s => s.Country).HasMaxLength(SurfSpot.CountryMaxLength).IsRequired();
        builder.Property(s => s.Description).HasMaxLength(SurfSpot.DescriptionMaxLength);

        builder.HasIndex(s => s.Slug).IsUnique();

        // Picos iniciais. Coordenadas conferidas no OpenStreetMap (Nominatim) em 2026-12-15.
        var seededAt = new DateTime(2026, 12, 15, 0, 0, 0, DateTimeKind.Utc);
        builder.HasData(
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000001", "Praia do Norte", "praia-do-norte", "Nazaré, Leiria", "Portugal",
                39.6228280, -9.0834021, "Famosa pelas ondas gigantes formadas pelo Canhão da Nazaré.", seededAt),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000002", "Praia da Nazaré", "praia-da-nazare", "Nazaré, Leiria", "Portugal",
                39.5971841, -9.0733041, "Praia principal da vila, abrigada ao sul do promontório do Sítio.", seededAt),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000003", "Maresias", "maresias", "São Sebastião, SP", "Brasil",
                -23.7931139, -45.5572124, null, seededAt),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000004", "Itamambuca", "itamambuca", "Ubatuba, SP", "Brasil",
                -23.4011469, -45.0013013, null, seededAt),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000005", "Joaquina", "joaquina", "Florianópolis, SC", "Brasil",
                -27.6342805, -48.4543517, null, seededAt),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000006", "Itaúna", "itauna", "Saquarema, RJ", "Brasil",
                -22.9359818, -42.4825457, null, seededAt));
    }

    // HasData exige valores fixos (Id e data), senão cada migration geraria dados diferentes.
    private static object Spot(string id, string name, string slug, string region, string country,
        double lat, double lon, string? description, DateTime createdAt) => new
    {
        Id = Guid.Parse(id),
        Name = name,
        Slug = slug,
        Region = region,
        Country = country,
        Latitude = lat,
        Longitude = lon,
        Description = description,
        CreatedAtUtc = createdAt
    };
}
