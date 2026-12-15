using Microsoft.AspNetCore.Identity;

namespace SurfCompany.Infrastructure.Identity;

/// <summary>
/// Conta de acesso (e-mail, hash da senha, bloqueio por tentativas). Gerenciada pelo ASP.NET Core Identity.
/// O login é pelo e-mail; o UserName do Identity guarda o próprio e-mail.
/// O @ público do surfista fica no UserProfile.
/// </summary>
public sealed class AppUser : IdentityUser<Guid>;
