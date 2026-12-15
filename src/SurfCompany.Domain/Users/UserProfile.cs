using System.Text.RegularExpressions;
using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Users;

/// <summary>
/// Perfil público do surfista. A conta (e-mail, senha) fica no Identity;
/// aqui ficam os dados que aparecem para a comunidade.
/// </summary>
public partial class UserProfile : Entity
{
    public const int UsernameMinLength = 3;
    public const int UsernameMaxLength = 30;
    public const int DisplayNameMaxLength = 60;
    public const int BioMaxLength = 300;
    public const int AvatarUrlMaxLength = 500;

    public Guid UserId { get; private set; }
    public string Username { get; private set; } = null!;
    public string DisplayName { get; private set; } = null!;
    public string? Bio { get; private set; }
    public string? AvatarUrl { get; private set; }
    public string? AvatarStorageId { get; private set; }
    public DateTime UpdatedAtUtc { get; private set; }

    private UserProfile() { }

    public UserProfile(Guid userId, string username, string displayName)
    {
        UserId = userId;
        Username = NormalizeUsername(username);
        DisplayName = ValidateDisplayName(displayName);
        UpdatedAtUtc = CreatedAtUtc;
    }

    public void UpdateDetails(string username, string displayName, string? bio)
    {
        Username = NormalizeUsername(username);
        DisplayName = ValidateDisplayName(displayName);

        var trimmedBio = string.IsNullOrWhiteSpace(bio) ? null : bio.Trim();
        if (trimmedBio?.Length > BioMaxLength)
            throw new DomainException($"A bio pode ter no máximo {BioMaxLength} caracteres.");
        Bio = trimmedBio;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    public void SetAvatar(string url, string storageId)
    {
        AvatarUrl = url;
        AvatarStorageId = storageId;
        UpdatedAtUtc = DateTime.UtcNow;
    }

    /// <summary>Nome de usuário: minúsculas, números, "_" e ".", de 3 a 30 caracteres.</summary>
    public static string NormalizeUsername(string username)
    {
        var normalized = (username ?? string.Empty).Trim().TrimStart('@').ToLowerInvariant();
        if (!UsernameRegex().IsMatch(normalized))
            throw new DomainException(
                $"O nome de usuário deve ter de {UsernameMinLength} a {UsernameMaxLength} caracteres: letras sem acento, números, \"_\" ou \".\".");
        return normalized;
    }

    private static string ValidateDisplayName(string displayName)
    {
        var trimmed = (displayName ?? string.Empty).Trim();
        if (trimmed.Length == 0) throw new DomainException("O nome de exibição é obrigatório.");
        if (trimmed.Length > DisplayNameMaxLength)
            throw new DomainException($"O nome de exibição pode ter no máximo {DisplayNameMaxLength} caracteres.");
        return trimmed;
    }

    [GeneratedRegex("^[a-z0-9_.]{3,30}$")]
    private static partial Regex UsernameRegex();
}
