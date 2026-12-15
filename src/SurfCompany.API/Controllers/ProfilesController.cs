using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Common.Images;
using SurfCompany.Application.Profiles;

namespace SurfCompany.API.Controllers;

[ApiController]
public sealed class ProfilesController(IProfileService profiles) : ControllerBase
{
    /// <summary>Perfil público de um surfista pelo @.</summary>
    [HttpGet("api/profiles/{username}")]
    [ProducesResponseType<ProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<ProfileDto> GetByUsername(string username, CancellationToken cancellationToken) =>
        profiles.GetByUsernameAsync(username, cancellationToken);

    /// <summary>O meu perfil. O usuário vem do token, nunca de um parâmetro.</summary>
    [Authorize]
    [HttpGet("api/me/profile")]
    [ProducesResponseType<ProfileDto>(StatusCodes.Status200OK)]
    public Task<ProfileDto> GetMine(CancellationToken cancellationToken) =>
        profiles.GetMineAsync(cancellationToken);

    [Authorize]
    [HttpPut("api/me/profile")]
    [ProducesResponseType<ProfileDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public Task<ProfileDto> UpdateMine(UpdateProfileRequest request, CancellationToken cancellationToken) =>
        profiles.UpdateMineAsync(request, cancellationToken);

    /// <summary>Troca a foto de perfil (JPG, PNG ou WEBP, até 5 MB).</summary>
    [Authorize]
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
