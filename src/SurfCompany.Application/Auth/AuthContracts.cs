using System.ComponentModel.DataAnnotations;
using SurfCompany.Domain.Users;

namespace SurfCompany.Application.Auth;

public sealed record RegisterRequest(
    [Required, EmailAddress, MaxLength(256)] string Email,
    [Required, MinLength(8), MaxLength(128)] string Password,
    [Required, MinLength(UserProfile.UsernameMinLength), MaxLength(UserProfile.UsernameMaxLength)] string Username,
    [Required, MaxLength(UserProfile.DisplayNameMaxLength)] string DisplayName);

public sealed record LoginRequest(
    [Required, EmailAddress, MaxLength(256)] string Email,
    [Required, MaxLength(128)] string Password);

public sealed record ForgotPasswordRequest([Required, EmailAddress, MaxLength(256)] string Email);

public sealed record ResetPasswordRequest(
    [Required, EmailAddress, MaxLength(256)] string Email,
    [Required, MaxLength(2048)] string Token,
    [Required, MinLength(8), MaxLength(128)] string NewPassword);

/// <summary>Dados básicos de quem está logado.</summary>
public sealed record CurrentUserDto(Guid Id, string Email, string Username, string DisplayName, string? AvatarUrl);

/// <summary>Resposta de login/cadastro/renovação. O refresh token NÃO vai no corpo: vai em cookie HttpOnly.</summary>
public sealed record AuthResponse(string AccessToken, DateTime AccessTokenExpiresAtUtc, CurrentUserDto User);

/// <summary>Resultado interno: a resposta + o refresh token que a API grava no cookie.</summary>
public sealed record AuthSession(AuthResponse Response, string RefreshToken, DateTime RefreshTokenExpiresAtUtc);

public interface IAuthService
{
    Task<AuthSession> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken);

    Task<AuthSession> LoginAsync(LoginRequest request, CancellationToken cancellationToken);

    Task<AuthSession> RefreshAsync(string refreshToken, CancellationToken cancellationToken);

    Task LogoutAsync(string refreshToken, CancellationToken cancellationToken);

    Task<CurrentUserDto> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>Sempre "dá certo" para quem chama, exista ou não o e-mail (não revela quem tem conta).</summary>
    Task ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken);

    Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken);
}

/// <summary>Para apagar a conta, a senha é pedida de novo.</summary>
public sealed record DeleteAccountRequest([Required, MaxLength(128)] string Password);

/// <summary>O que some se a pessoa apagar a conta (mostrado antes de confirmar).</summary>
public sealed record AccountDataDto(int Sessions, int Photos, int Comments);

public interface IAccountDeletionService
{
    Task<AccountDataDto> GetSummaryAsync(Guid userId, CancellationToken cancellationToken);

    /// <summary>Apaga a conta e tudo o que a pessoa criou (sessões, fotos, comentários, curtidas, notas, seguidores, avisos).</summary>
    Task DeleteAsync(Guid userId, DeleteAccountRequest request, CancellationToken cancellationToken);
}
