using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace SurfCompany.API.Auth;

public static class RateLimitPolicies
{
    public const string Auth = "auth";
    public const string Social = "social";

    /// <summary>
    /// Auth: limita login, cadastro e recuperação de senha por IP (padrão: 10 por minuto).
    /// Junto com o bloqueio de conta do Identity, freia ataques de força bruta e spam de cadastro.
    /// Social: limita curtidas, comentários, notas, denúncias, seguir e amizade por USUÁRIO
    /// (padrão: 60 por minuto) — bem acima do uso normal, mas barra robôs de spam.
    /// </summary>
    public static IServiceCollection AddAppRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var authPerMinute = configuration.GetValue("RateLimiting:AuthPermitPerMinute", 10);
        var socialPerMinute = configuration.GetValue("RateLimiting:SocialPermitPerMinute", 60);

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(Auth, context => PerMinute(context.Connection.RemoteIpAddress?.ToString() ?? "unknown", authPerMinute));
            // "sub" = id do usuário dentro do token; sem login (não deveria acontecer nessas rotas) conta pelo IP.
            options.AddPolicy(Social, context => PerMinute(
                context.User.FindFirst("sub")?.Value ?? $"ip:{context.Connection.RemoteIpAddress}", socialPerMinute));
        });
        return services;
    }

    private static RateLimitPartition<string> PerMinute(string key, int permits) =>
        RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = permits,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        });
}
