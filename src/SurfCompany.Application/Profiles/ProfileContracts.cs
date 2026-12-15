using System.ComponentModel.DataAnnotations;
using SurfCompany.Domain.Users;

namespace SurfCompany.Application.Profiles;

/// <summary>Perfil público. Não inclui e-mail nem nenhum dado de conta.</summary>
public sealed record ProfileDto(
    string Username,
    string DisplayName,
    string? Bio,
    string? AvatarUrl,
    DateTime MemberSinceUtc);

public sealed record UpdateProfileRequest(
    [Required, MinLength(UserProfile.UsernameMinLength), MaxLength(UserProfile.UsernameMaxLength)] string Username,
    [Required, MaxLength(UserProfile.DisplayNameMaxLength)] string DisplayName,
    [MaxLength(UserProfile.BioMaxLength)] string? Bio);

public interface IProfileService
{
    Task<ProfileDto> GetByUsernameAsync(string username, CancellationToken cancellationToken);

    Task<ProfileDto> GetMineAsync(CancellationToken cancellationToken);

    Task<ProfileDto> UpdateMineAsync(UpdateProfileRequest request, CancellationToken cancellationToken);

    Task<ProfileDto> UpdateMyAvatarAsync(Stream content, string fileName, long length, CancellationToken cancellationToken);
}
