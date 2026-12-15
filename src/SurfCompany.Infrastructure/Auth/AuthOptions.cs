namespace SurfCompany.Infrastructure.Auth;

/// <summary>Configuração do JWT (seção "Jwt"). A SigningKey vem de user-secrets/variável de ambiente, nunca do repositório.</summary>
public sealed class JwtOptions
{
    public const string SectionName = "Jwt";

    public string Issuer { get; set; } = "SurfCompany";
    public string Audience { get; set; } = "SurfCompany.Web";
    public string SigningKey { get; set; } = string.Empty;
    public int AccessTokenMinutes { get; set; } = 15;
    public int RefreshTokenDays { get; set; } = 14;
}

/// <summary>Configuração geral (seção "App").</summary>
public sealed class AppOptions
{
    public const string SectionName = "App";

    /// <summary>Endereço do front, usado para montar o link de redefinição de senha.</summary>
    public string FrontendBaseUrl { get; set; } = "http://localhost:5173";
}
