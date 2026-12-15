namespace SurfCompany.API.Auth;

/// <summary>
/// O refresh token vive num cookie:
/// - HttpOnly: JavaScript não lê (protege contra XSS);
/// - Secure: só trafega em HTTPS (localhost é exceção dos navegadores);
/// - SameSite=Strict: o navegador não envia em requisições vindas de outros sites (protege contra CSRF);
/// - Path=/api/auth: só vai para as rotas de autenticação, não para o resto da API.
/// </summary>
public static class RefreshTokenCookie
{
    public const string Name = "sc_refresh";
    private const string Path = "/api/auth";

    public static void Write(HttpResponse response, string token, DateTime expiresAtUtc) =>
        response.Cookies.Append(Name, token, Options(expiresAtUtc));

    public static void Clear(HttpResponse response) =>
        response.Cookies.Delete(Name, Options(expiresAtUtc: null));

    public static string? Read(HttpRequest request) =>
        request.Cookies.TryGetValue(Name, out var value) && !string.IsNullOrWhiteSpace(value) ? value : null;

    private static CookieOptions Options(DateTime? expiresAtUtc) => new()
    {
        HttpOnly = true,
        Secure = true,
        SameSite = SameSiteMode.Strict,
        Path = Path,
        Expires = expiresAtUtc,
        IsEssential = true
    };
}
