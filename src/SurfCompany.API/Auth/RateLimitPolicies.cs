using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace SurfCompany.API.Auth;

public static class RateLimitPolicies
{
    public const string Auth = "auth";
    public const string Social = "social";
    public const string Uploads = "uploads";

    /// <summary>
    /// Auth: limita login, cadastro e recuperação de senha por IP (padrão: 10 por minuto).
    /// Junto com o bloqueio de conta do Identity, freia ataques de força bruta e spam de cadastro.
    /// Social: limita curtidas, comentários, notas, denúncias, seguir, amizade e favoritas por USUÁRIO
    /// (padrão: 60 por minuto) — bem acima do uso normal, mas barra robôs de spam.
    /// Uploads: criar/editar/apagar sessão e trocar perfil/foto, por USUÁRIO (padrão: 20 por minuto). Cada foto
    /// vai para o Cloudinary, que tem cota: sem esse limite um robô gastaria a cota inteira.
    /// Geral: qualquer pedido, por IP (padrão: 300 por minuto). Protege as rotas públicas (previsão, feed, perfis)
    /// de alguém chamando sem parar.
    /// </summary>
    public static IServiceCollection AddAppRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var authPerMinute = configuration.GetValue("RateLimiting:AuthPermitPerMinute", 10);
        var socialPerMinute = configuration.GetValue("RateLimiting:SocialPermitPerMinute", 60);
        var uploadsPerMinute = configuration.GetValue("RateLimiting:UploadsPermitPerMinute", 20);
        var globalPerMinute = configuration.GetValue("RateLimiting:GlobalPermitPerMinute", 300);

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(Auth, context => PerMinute(IpOf(context), authPerMinute));
            options.AddPolicy(Social, context => PerMinute(UserOrIp(context), socialPerMinute));
            options.AddPolicy(Uploads, context => PerMinute(UserOrIp(context), uploadsPerMinute));
            options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context => PerMinute(IpOf(context), globalPerMinute));
        });
        return services;
    }

    private static string IpOf(HttpContext context) => context.Connection.RemoteIpAddress?.ToString() ?? "unknown";

    /// <summary>"sub" = id do usuário dentro do token; sem login (não deveria acontecer nessas rotas) conta pelo IP.</summary>
    private static string UserOrIp(HttpContext context) => context.User.FindFirst("sub")?.Value ?? $"ip:{IpOf(context)}";

    private static RateLimitPartition<string> PerMinute(string key, int permits) =>
        RateLimitPartition.GetFixedWindowLimiter(key, _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = permits,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        });
}
