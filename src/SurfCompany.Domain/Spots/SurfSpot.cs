using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Spots;

/// <summary>
/// Pico de surf (praia ou ponto específico de uma praia).
/// As coordenadas são do local público, nunca de um usuário.
/// </summary>
public class SurfSpot : Entity
{
    public const int NameMaxLength = 120;
    public const int SlugMaxLength = 140;
    public const int RegionMaxLength = 120;
    public const int CountryMaxLength = 80;
    public const int DescriptionMaxLength = 1000;

    public string Name { get; private set; } = null!;
    public string Slug { get; private set; } = null!;
    public string Region { get; private set; } = null!;
    public string Country { get; private set; } = null!;
    public double Latitude { get; private set; }
    public double Longitude { get; private set; }
    public string? Description { get; private set; }

    /// <summary>
    /// Ponto no mar usado para buscar a previsão, quando a praia cai fora da grade do modelo
    /// (perto da costa o quadrado da grade pode ser terra). Hoje nenhum pico usa: o Météo-France (~9 km) tem mar perto de todos.
    /// Sem ele, usa a própria coordenada do pico.
    /// </summary>
    public double? ForecastLatitude { get; private set; }
    public double? ForecastLongitude { get; private set; }

    /// <summary>
    /// Para onde a praia "olha" (de frente para o mar), em graus: 0 = norte, 90 = leste, 180 = sul.
    /// Serve para dizer se o vento é terral, cruzado ou maral.
    /// </summary>
    public double? BeachFacingDeg { get; private set; }

    public double ForecastPointLatitude => ForecastLatitude ?? Latitude;
    public double ForecastPointLongitude => ForecastLongitude ?? Longitude;

    // Construtor vazio exigido pelo EF Core para materializar a entidade.
    private SurfSpot() { }

    public SurfSpot(string name, string slug, string region, string country,
        double latitude, double longitude, string? description = null)
    {
        if (string.IsNullOrWhiteSpace(name)) throw new DomainException("O nome do pico é obrigatório.");
        if (string.IsNullOrWhiteSpace(slug)) throw new DomainException("O slug do pico é obrigatório.");
        if (latitude is < -90 or > 90) throw new DomainException("Latitude deve estar entre -90 e 90.");
        if (longitude is < -180 or > 180) throw new DomainException("Longitude deve estar entre -180 e 180.");

        Name = name.Trim();
        Slug = slug.Trim().ToLowerInvariant();
        Region = region.Trim();
        Country = country.Trim();
        Latitude = latitude;
        Longitude = longitude;
        Description = string.IsNullOrWhiteSpace(description) ? null : description.Trim();
    }
}
