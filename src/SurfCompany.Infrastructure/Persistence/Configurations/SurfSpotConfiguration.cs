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

        // Picos iniciais (só Brasil nesta etapa). Coordenadas conferidas no OpenStreetMap (Nominatim) em 2026-12-15.
        // facing = para onde a praia olha: ESTIMATIVA pela linha da costa no satélite (2026-12-17), a conferir.
        var seededAt = new DateTime(2026, 12, 15, 0, 0, 0, DateTimeKind.Utc);
        builder.HasData(
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000003", "Maresias", "maresias", "São Sebastião, SP", "Brasil",
                -23.7931139, -45.5572124, null, seededAt, facing: 180),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000004", "Itamambuca", "itamambuca", "Ubatuba, SP", "Brasil",
                -23.4011469, -45.0013013, null, seededAt, facing: 110),
            // A célula da grade mais próxima da Joaquina é terra (o modelo devolve 0 m). A previsão usa um ponto
            // ~10 km mar adentro, a leste, em mar aberto (praia voltada para leste). Conferido na API em 2026-12-16.
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000005", "Joaquina", "joaquina", "Florianópolis, SC", "Brasil",
                -27.6342805, -48.4543517, null, seededAt, forecastLat: -27.64, forecastLon: -48.35, facing: 95),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000006", "Itaúna", "itauna", "Saquarema, RJ", "Brasil",
                -22.9359818, -42.4825457, null, seededAt, facing: 170),
            // Bonete: coordenada do OpenStreetMap (Nominatim, 2026-12-17). Praia virada para sudoeste: linha da areia
            // no rumo 137° e o mar a SO no satélite. A grade do modelo cai em mar aberto ao sul de Ilhabela (conferido na API).
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000007", "Bonete", "bonete", "Ilhabela, SP", "Brasil",
                -23.9180815, -45.3442228, null, new DateTime(2026, 12, 17, 0, 0, 0, DateTimeKind.Utc), facing: 225));
    }

    // HasData exige valores fixos (Id e data), senão cada migration geraria dados diferentes.
    private static object Spot(string id, string name, string slug, string region, string country,
        double lat, double lon, string? description, DateTime createdAt, double? forecastLat = null, double? forecastLon = null,
        double? facing = null) => new
    {
        Id = Guid.Parse(id),
        Name = name,
        Slug = slug,
        Region = region,
        Country = country,
        Latitude = lat,
        Longitude = lon,
        Description = description,
        ForecastLatitude = forecastLat,
        ForecastLongitude = forecastLon,
        BeachFacingDeg = facing,
        CreatedAtUtc = createdAt
    };
}
