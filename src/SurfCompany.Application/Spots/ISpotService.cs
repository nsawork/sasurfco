namespace SurfCompany.Application.Spots;

public interface ISpotService
{
    Task<IReadOnlyList<SpotDto>> ListAsync(CancellationToken cancellationToken);

    Task<SpotDto> GetBySlugAsync(string slug, CancellationToken cancellationToken);
}
