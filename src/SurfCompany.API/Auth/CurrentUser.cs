using Microsoft.IdentityModel.JsonWebTokens;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.API.Auth;

/// <summary>Lê o id do usuário do token JWT já validado pelo middleware de autenticação.</summary>
public sealed class CurrentUser(IHttpContextAccessor accessor) : ICurrentUser
{
    public Guid? UserId =>
        Guid.TryParse(accessor.HttpContext?.User.FindFirst(JwtRegisteredClaimNames.Sub)?.Value, out var id) ? id : null;

    public Guid RequireUserId() => UserId ?? throw new UnauthorizedException();
}
