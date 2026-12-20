using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SurfCompany.API.Auth;
using SurfCompany.Application.Common.Images;
using SurfCompany.Application.Profiles;
using SurfCompany.Application.Spots;

namespace SurfCompany.API.Controllers;

[ApiController]
public sealed class ProfilesController(IProfileService profiles, IFavoriteService favorites) : ControllerBase
{
    /// <summary>Perfil público de um surfista pelo @.</summary>
    [HttpGet("api/profiles/{username}")]
    [ProducesResponseType<ProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<ProfileDto> GetByUsername(string username, CancellationToken cancellationToken) =>
        profiles.GetByUsernameAsync(username, cancellationToken);

    /// <summary>Praias favoritas de um surfista (aparecem na aba Praias do perfil).</summary>
    [HttpGet("api/profiles/{username}/favorites")]
    [ProducesResponseType<IReadOnlyList<SpotDto>>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<IReadOnlyList<SpotDto>> Favorites(string username, CancellationToken cancellationToken) =>
        favorites.ListByUserAsync(username, cancellationToken);

    /// <summary>O meu perfil. O usuário vem do token, nunca de um parâmetro.</summary>
    [Authorize]
    [HttpGet("api/me/profile")]
    [ProducesResponseType<ProfileDto>(StatusCodes.Status200OK)]
    public Task<ProfileDto> GetMine(CancellationToken cancellationToken) =>
        profiles.GetMineAsync(cancellationToken);

    [Authorize]
    [EnableRateLimiting(RateLimitPolicies.Uploads)]
    [HttpPut("api/me/profile")]
    [ProducesResponseType<ProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public Task<ProfileDto> UpdateMine(UpdateProfileRequest request, CancellationToken cancellationToken) =>
        profiles.UpdateMineAsync(request, cancellationToken);

    /// <summary>Troca a foto de perfil (JPG, PNG ou WEBP, até 5 MB).</summary>
    [Authorize]
    [EnableRateLimiting(RateLimitPolicies.Uploads)]
    [HttpPut("api/me/avatar")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(ImageValidator.MaxBytes + 64 * 1024)]
    [ProducesResponseType<ProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ProfileDto> UpdateAvatar(IFormFile file, CancellationToken cancellationToken)
    {
        await using var stream = file.OpenReadStream();
        // O nome original do arquivo é ignorado: vem do cliente e não é confiável.
        return await profiles.UpdateMyAvatarAsync(stream, "avatar", file.Length, cancellationToken);
    }
}
