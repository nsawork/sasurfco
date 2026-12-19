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
                -23.9180815, -45.3442228, null, new DateTime(2026, 12, 17, 0, 0, 0, DateTimeKind.Utc), facing: 225),

            // Guarujá (2026-12-18). Coordenada = centro da praia no OpenStreetMap (natural=beach, via Overpass).
            // facing = ESTIMATIVA pela linha da areia (eixo do contorno da praia), com o lado do mar conferido na
            // linha da costa do OSM (o mar fica à direita do traçado). Em Iporanga as duas contas divergem (enseada
            // entre pedras); ficou a da areia, que abre para leste.
            // O modelo de ondas tem pontos a cada ~25 km: Tombo e Pitangueiras (viradas para SSE) usam o ponto
            // mais próximo, ao sul (24°S 46,25°O); as viradas para leste/sudeste usam o ponto de mar aberto a leste
            // (24°S 46°O). Ondas, vento e maré conferidos na API nesses pontos em 2026-12-18.
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000008", "São Pedro", "sao-pedro", "Guarujá, SP", "Brasil",
                -23.91013, -46.1644586, null, Guaruja, forecastLat: -24, forecastLon: -46, facing: 139),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000009", "Tombo", "tombo", "Guarujá, SP", "Brasil",
                -24.0143295, -46.2725822, null, Guaruja, facing: 149),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000000a", "Pitangueiras", "pitangueiras", "Guarujá, SP", "Brasil",
                -23.9993119, -46.2584195, null, Guaruja, facing: 151),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000000b", "Pernambuco", "pernambuco", "Guarujá, SP", "Brasil",
                -23.9663842, -46.1839051, null, Guaruja, forecastLat: -24, forecastLon: -46, facing: 104),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000000c", "Praia Branca", "praia-branca", "Guarujá, SP", "Brasil",
                -23.8667973, -46.1337548, null, Guaruja, forecastLat: -24, forecastLon: -46, facing: 124),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000000d", "Iporanga", "iporanga", "Guarujá, SP", "Brasil",
                -23.9026193, -46.1523427, null, Guaruja, forecastLat: -24, forecastLon: -46, facing: 80),

            // Litoral norte e sul de SP (2026-12-19). Mesmo método do Guarujá: centro da areia no OpenStreetMap
            // (natural=beach, via Overpass) e facing = ESTIMATIVA pela linha da costa do OSM (mar à direita do traçado).
            // Nas enseadas entre pedras (Camburi, Paúba, as Vermelhas e o Sonho) a costa fica ambígua; ali valeu o eixo
            // do contorno da areia. Todas caem perto de um ponto de mar do modelo de ondas (conferido na API);
            // a Enseada de Bertioga, virada para leste, usa o ponto de mar aberto a leste (24°S 46°O), como o Guarujá.
            // Praia Grande (cidade): o trecho do Boqueirão, o central.
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000000e", "Juquehy", "juquehy", "São Sebastião, SP", "Brasil",
                -23.76927, -45.73839, null, LitoralSp, facing: 185),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000000f", "Camburi", "camburi", "São Sebastião, SP", "Brasil",
                -23.77803, -45.65280, null, LitoralSp, facing: 170),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000010", "Paúba", "pauba", "São Sebastião, SP", "Brasil",
                -23.80280, -45.55267, null, LitoralSp, facing: 245),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000011", "Enseada", "enseada-bertioga", "Bertioga, SP", "Brasil",
                -23.84686, -46.12908, null, LitoralSp, forecastLat: -24, forecastLon: -46, facing: 121),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000012", "Riviera", "riviera", "Bertioga, SP", "Brasil",
                -23.80900, -46.01994, null, LitoralSp, facing: 156),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000013", "Itaguaré", "itaguare", "Bertioga, SP", "Brasil",
                -23.78920, -45.98309, null, LitoralSp, facing: 153),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000014", "Vermelha do Norte", "vermelha-do-norte", "Ubatuba, SP", "Brasil",
                -23.41739, -45.03538, null, LitoralSp, facing: 140),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000015", "Vermelha do Centro", "vermelha-do-centro", "Ubatuba, SP", "Brasil",
                -23.46353, -45.04914, null, LitoralSp, facing: 137),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000016", "Praia Grande", "praia-grande-ubatuba", "Ubatuba, SP", "Brasil",
                -23.47266, -45.06565, null, LitoralSp, facing: 136),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000017", "Praia do Sonho", "praia-do-sonho", "Itanhaém, SP", "Brasil",
                -24.19450, -46.79818, null, LitoralSp, facing: 150),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000018", "Boqueirão", "boqueirao", "Praia Grande, SP", "Brasil",
                -24.01439, -46.41383, null, LitoralSp, facing: 183),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-000000000019", "Baleia", "baleia", "São Sebastião, SP", "Brasil",
                -23.77690, -45.67450, null, LitoralSp, facing: 188),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000001a", "Boracéia", "boraceia", "Bertioga, SP", "Brasil",
                -23.76011, -45.83750, null, LitoralSp, facing: 175),
            // Astúrias: enseada curva entre pedras, a costa e o contorno da areia divergem; ficou a da costa (sudeste),
            // parecida com as vizinhas Tombo e Pitangueiras. Quebra-Mar (Santos): a areia do José Menino em frente ao
            // Parque Quebra-Mar. As três usam o ponto de mar aberto ao sul do Guarujá (o mais próximo, conferido na API).
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000001b", "Astúrias", "asturias", "Guarujá, SP", "Brasil",
                -24.00744, -46.26757, null, LitoralSp, facing: 126),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000001c", "Enseada", "enseada-guaruja", "Guarujá, SP", "Brasil",
                -23.98936, -46.22546, null, LitoralSp, facing: 169),
            Spot("8f6d2a1e-0b1c-4c5e-9a10-00000000001d", "Quebra-Mar", "quebra-mar", "Santos, SP", "Brasil",
                -23.97120, -46.35000, null, LitoralSp, facing: 177));
    }

    private static readonly DateTime Guaruja = new(2026, 12, 18, 0, 0, 0, DateTimeKind.Utc);
    private static readonly DateTime LitoralSp = new(2026, 12, 19, 0, 0, 0, DateTimeKind.Utc);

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
