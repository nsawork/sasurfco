namespace SurfCompany.Application.Spots;

/// <summary>
/// O que a API devolve sobre um pico. Nunca expomos a entidade diretamente.
/// </summary>
public sealed record SpotDto(
    Guid Id,
    string Name,
    string Slug,
    string Region,
    string Country,
    double Latitude,
    double Longitude,
    string? Description);
