using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SurfCompany.API.Auth;
using SurfCompany.Application.Auth;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.API.Controllers;

[ApiController]
[Route("api/auth")]
public sealed class AuthController(IAuthService auth, IAccountDeletionService accounts, ICurrentUser currentUser) : ControllerBase
{
    /// <summary>Cria a conta e já entra. O refresh token vai no cookie HttpOnly.</summary>
    [HttpPost("register")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AuthResponse>> Register(RegisterRequest request, CancellationToken cancellationToken)
    {
        var session = await auth.RegisterAsync(request, cancellationToken);
        RefreshTokenCookie.Write(Response, session.RefreshToken, session.RefreshTokenExpiresAtUtc);
        return StatusCode(StatusCodes.Status201Created, session.Response);
    }

    [HttpPost("login")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<AuthResponse> Login(LoginRequest request, CancellationToken cancellationToken)
    {
        var session = await auth.LoginAsync(request, cancellationToken);
        RefreshTokenCookie.Write(Response, session.RefreshToken, session.RefreshTokenExpiresAtUtc);
        return session.Response;
    }

    /// <summary>Troca o refresh token do cookie por um novo access token (e um novo refresh token).</summary>
    [HttpPost("refresh")]
    [ProducesResponseType<AuthResponse>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized)]
    public async Task<AuthResponse> Refresh(CancellationToken cancellationToken)
    {
        var token = RefreshTokenCookie.Read(Request) ?? throw new UnauthorizedException("Sessão não encontrada.");
        try
        {
            var session = await auth.RefreshAsync(token, cancellationToken);
            RefreshTokenCookie.Write(Response, session.RefreshToken, session.RefreshTokenExpiresAtUtc);
            return session.Response;
        }
        catch (UnauthorizedException)
        {
            RefreshTokenCookie.Clear(Response);
            throw;
        }
    }

    [HttpPost("logout")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Logout(CancellationToken cancellationToken)
    {
        var token = RefreshTokenCookie.Read(Request);
        if (token is not null) await auth.LogoutAsync(token, cancellationToken);
        RefreshTokenCookie.Clear(Response);
        return NoContent();
    }

    [Authorize]
    [HttpGet("me")]
    [ProducesResponseType<CurrentUserDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status401Unauthorized)]
    public Task<CurrentUserDto> Me(CancellationToken cancellationToken) =>
        auth.GetCurrentUserAsync(currentUser.RequireUserId(), cancellationToken);

    /// <summary>Envia o link de redefinição. Responde 202 sempre, exista ou não a conta.</summary>
    [HttpPost("forgot-password")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType(StatusCodes.Status202Accepted)]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        await auth.ForgotPasswordAsync(request, cancellationToken);
        return Accepted();
    }

    [HttpPost("reset-password")]
    [EnableRateLimiting(RateLimitPolicies.Auth)]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> ResetPassword(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        await auth.ResetPasswordAsync(request, cancellationToken);
        return NoContent();
    }

    /// <summary>Quantas sessões, fotos e comentários eu tenho (mostrado antes de apagar a conta).</summary>
    [Authorize]
    [HttpGet("/api/me/data-summary")]
    [ProducesResponseType<AccountDataDto>(StatusCodes.Status200OK)]
    public Task<AccountDataDto> DataSummary(CancellationToken cancellationToken) =>
        accounts.GetSummaryAsync(currentUser.RequireUserId(), cancellationToken);

    /// <summary>Apaga a minha conta e tudo o que eu criei. Pede a senha de novo. Sem volta.</summary>
    [Authorize]
    [HttpDelete("/api/me")]
    [EnableRateLimiting(RateLimitPolicies.Auth)] // limita tentativas de adivinhar a senha
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    public async Task<IActionResult> DeleteAccount(DeleteAccountRequest request, CancellationToken cancellationToken)
    {
        await accounts.DeleteAsync(currentUser.RequireUserId(), request, cancellationToken);
        RefreshTokenCookie.Clear(Response);
        return NoContent();
    }
}
