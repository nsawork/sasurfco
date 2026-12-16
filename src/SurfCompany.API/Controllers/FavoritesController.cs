using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Spots;

namespace SurfCompany.API.Controllers;

/// <summary>Picos favoritos de quem está logado.</summary>
[ApiController]
[Authorize]
[Route("api/me/favorites")]
public sealed class FavoritesController(IFavoriteService favorites) : ControllerBase
{
    [HttpGet]
    [ProducesResponseType<IReadOnlyList<SpotDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<SpotDto>> List(CancellationToken cancellationToken) =>
        favorites.ListMineAsync(cancellationToken);

    /// <summary>PUT porque repetir dá o mesmo resultado: o pico continua favorito.</summary>
    [HttpPut("{slug}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Add(string slug, CancellationToken cancellationToken)
    {
        await favorites.AddAsync(slug, cancellationToken);
        return NoContent();
    }

    [HttpDelete("{slug}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> Remove(string slug, CancellationToken cancellationToken)
    {
        await favorites.RemoveAsync(slug, cancellationToken);
        return NoContent();
    }
}
