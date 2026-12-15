using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Spots;

namespace SurfCompany.API.Controllers;

[ApiController]
[Route("api/spots")]
public sealed class SpotsController(ISpotService spots) : ControllerBase
{
    /// <summary>Lista todos os picos cadastrados.</summary>
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<SpotDto>>(StatusCodes.Status200OK)]
    public async Task<IReadOnlyList<SpotDto>> List(CancellationToken cancellationToken) =>
        await spots.ListAsync(cancellationToken);

    /// <summary>Detalhes de um pico pelo slug (ex.: praia-do-norte).</summary>
    [HttpGet("{slug}")]
    [ProducesResponseType<SpotDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<SpotDto> GetBySlug(string slug, CancellationToken cancellationToken) =>
        await spots.GetBySlugAsync(slug, cancellationToken);
}
