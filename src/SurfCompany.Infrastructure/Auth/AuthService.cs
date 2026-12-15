using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SurfCompany.Application.Auth;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Users;
using SurfCompany.Infrastructure.Identity;
using SurfCompany.Infrastructure.Persistence;

namespace SurfCompany.Infrastructure.Auth;

public sealed class AuthService(
    UserManager<AppUser> users,
    AppDbContext db,
    TokenService tokens,
    IEmailSender emailSender,
    IOptions<AppOptions> appOptions,
    TimeProvider clock,
    ILogger<AuthService> logger) : IAuthService
{
    // Mesma mensagem para e-mail inexistente e senha errada: não revela quem tem conta.
    private const string InvalidCredentials = "E-mail ou senha inválidos.";
    private const string SessionExpired = "Sua sessão expirou. Entre novamente.";

    // Duas abas renovando juntas reapresentam o token antigo por alguns segundos; isso não é roubo.
    private static readonly TimeSpan ReuseGracePeriod = TimeSpan.FromSeconds(30);

    public async Task<AuthSession> RegisterAsync(RegisterRequest request, CancellationToken cancellationToken)
    {
        var email = request.Email.Trim();
        var username = UserProfile.NormalizeUsername(request.Username);

        if (await users.FindByEmailAsync(email) is not null)
            throw new ConflictException("Este e-mail já está cadastrado.");
        if (await db.UserProfiles.AnyAsync(p => p.Username == username, cancellationToken))
            throw new ConflictException("Esse nome de usuário já está em uso.");

        // Conta + perfil + token na mesma transação: ou cria tudo, ou nada.
        var strategy = db.Database.CreateExecutionStrategy();
        return await strategy.ExecuteAsync(async () =>
        {
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            var user = new AppUser { Id = Guid.NewGuid(), UserName = email, Email = email };
            var result = await users.CreateAsync(user, request.Password);
            if (!result.Succeeded) throw ToValidationException(result, "password");

            var profile = new UserProfile(user.Id, username, request.DisplayName);
            db.UserProfiles.Add(profile);

            var session = await IssueSessionAsync(user, profile, familyId: Guid.NewGuid(), replacing: null, cancellationToken);
            await transaction.CommitAsync(cancellationToken);

            logger.LogInformation("Nova conta criada {UserId}", user.Id);
            return session;
        });
    }

    public async Task<AuthSession> LoginAsync(LoginRequest request, CancellationToken cancellationToken)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim())
            ?? throw new UnauthorizedException(InvalidCredentials);

        if (await users.IsLockedOutAsync(user))
            throw new UnauthorizedException("Muitas tentativas seguidas. Tente de novo em alguns minutos.");

        if (!await users.CheckPasswordAsync(user, request.Password))
        {
            await users.AccessFailedAsync(user);
            logger.LogWarning("Senha incorreta para {UserId}", user.Id);
            throw new UnauthorizedException(InvalidCredentials);
        }

        await users.ResetAccessFailedCountAsync(user);
        var profile = await db.UserProfiles.SingleAsync(p => p.UserId == user.Id, cancellationToken);
        return await IssueSessionAsync(user, profile, familyId: Guid.NewGuid(), replacing: null, cancellationToken);
    }

    public async Task<AuthSession> RefreshAsync(string refreshToken, CancellationToken cancellationToken)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        var hash = TokenService.HashRefreshToken(refreshToken);
        var stored = await db.RefreshTokens.SingleOrDefaultAsync(t => t.TokenHash == hash, cancellationToken)
            ?? throw new UnauthorizedException(SessionExpired);

        if (!stored.IsActive(now))
        {
            var wasRotated = stored.ReplacedByTokenId is not null;
            if (wasRotated && stored.RevokedAtUtc < now - ReuseGracePeriod)
            {
                // Token já trocado sendo usado de novo: alguém pode ter copiado. Derruba o login inteiro.
                logger.LogWarning("Reuso de refresh token detectado; revogando a sessão do usuário {UserId}", stored.UserId);
                await RevokeFamilyAsync(stored.FamilyId, now, cancellationToken);
            }
            throw new UnauthorizedException(SessionExpired);
        }

        var user = await users.FindByIdAsync(stored.UserId.ToString());
        if (user is null || await users.IsLockedOutAsync(user))
            throw new UnauthorizedException(SessionExpired);

        var profile = await db.UserProfiles.SingleAsync(p => p.UserId == user.Id, cancellationToken);
        try
        {
            return await IssueSessionAsync(user, profile, stored.FamilyId, replacing: stored, cancellationToken);
        }
        catch (DbUpdateConcurrencyException)
        {
            // Outra requisição renovou este mesmo token primeiro.
            throw new UnauthorizedException(SessionExpired);
        }
    }

    public async Task LogoutAsync(string refreshToken, CancellationToken cancellationToken)
    {
        var hash = TokenService.HashRefreshToken(refreshToken);
        var stored = await db.RefreshTokens.AsNoTracking().SingleOrDefaultAsync(t => t.TokenHash == hash, cancellationToken);
        if (stored is not null)
            await RevokeFamilyAsync(stored.FamilyId, clock.GetUtcNow().UtcDateTime, cancellationToken);
    }

    public async Task<CurrentUserDto> GetCurrentUserAsync(Guid userId, CancellationToken cancellationToken)
    {
        var user = await users.FindByIdAsync(userId.ToString()) ?? throw new UnauthorizedException();
        var profile = await db.UserProfiles.AsNoTracking().SingleAsync(p => p.UserId == userId, cancellationToken);
        return ToCurrentUser(user, profile);
    }

    public async Task ForgotPasswordAsync(ForgotPasswordRequest request, CancellationToken cancellationToken)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim());
        if (user is null) return;

        var token = await users.GeneratePasswordResetTokenAsync(user);
        var link = $"{appOptions.Value.FrontendBaseUrl.TrimEnd('/')}/redefinir-senha" +
                   $"?email={Uri.EscapeDataString(user.Email!)}&token={Uri.EscapeDataString(token)}";

        await emailSender.SendPasswordResetAsync(user.Email!, link, cancellationToken);
    }

    public async Task ResetPasswordAsync(ResetPasswordRequest request, CancellationToken cancellationToken)
    {
        var user = await users.FindByEmailAsync(request.Email.Trim())
            ?? throw new ValidationException("token", "Link inválido ou expirado. Peça um novo.");

        var result = await users.ResetPasswordAsync(user, request.Token, request.NewPassword);
        if (!result.Succeeded)
        {
            var invalidToken = result.Errors.Any(e => e.Code == nameof(IdentityErrorDescriber.InvalidToken));
            throw ToValidationException(result, invalidToken ? "token" : "newPassword");
        }

        // Senha nova: encerra todos os logins abertos e libera um eventual bloqueio.
        await users.ResetAccessFailedCountAsync(user);
        await users.SetLockoutEndDateAsync(user, null);
        var now = clock.GetUtcNow().UtcDateTime;
        await db.RefreshTokens
            .Where(t => t.UserId == user.Id && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, now), cancellationToken);

        logger.LogInformation("Senha redefinida para {UserId}", user.Id);
    }

    private async Task<AuthSession> IssueSessionAsync(
        AppUser user, UserProfile profile, Guid familyId, RefreshToken? replacing, CancellationToken cancellationToken)
    {
        var refreshValue = TokenService.CreateRefreshTokenValue();
        var refreshExpires = tokens.RefreshTokenExpiry();
        var refresh = new RefreshToken(user.Id, TokenService.HashRefreshToken(refreshValue), familyId, refreshExpires);

        db.RefreshTokens.Add(refresh);
        replacing?.Revoke(clock.GetUtcNow().UtcDateTime, refresh.Id);
        await db.SaveChangesAsync(cancellationToken);

        var (accessToken, accessExpires) = tokens.CreateAccessToken(user.Id, profile.Username);
        return new AuthSession(new AuthResponse(accessToken, accessExpires, ToCurrentUser(user, profile)), refreshValue, refreshExpires);
    }

    private Task RevokeFamilyAsync(Guid familyId, DateTime nowUtc, CancellationToken cancellationToken) =>
        db.RefreshTokens
            .Where(t => t.FamilyId == familyId && t.RevokedAtUtc == null)
            .ExecuteUpdateAsync(s => s.SetProperty(t => t.RevokedAtUtc, nowUtc), cancellationToken);

    private static CurrentUserDto ToCurrentUser(AppUser user, UserProfile profile) =>
        new(user.Id, user.Email!, profile.Username, profile.DisplayName, profile.AvatarUrl);

    private static ValidationException ToValidationException(IdentityResult result, string field) =>
        new(new Dictionary<string, string[]> { [field] = result.Errors.Select(e => e.Description).ToArray() });
}
