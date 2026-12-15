using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;

namespace SurfCompany.API.Auth;

public static class RateLimitPolicies
{
    public const string Auth = "auth";

    /// <summary>
    /// Limita login, cadastro e recuperação de senha por IP (padrão: 10 por minuto).
    /// Junto com o bloqueio de conta do Identity, freia ataques de força bruta e spam de cadastro.
    /// </summary>
    public static IServiceCollection AddAppRateLimiting(this IServiceCollection services, IConfiguration configuration)
    {
        var permitPerMinute = configuration.GetValue("RateLimiting:AuthPermitPerMinute", 10);

        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.AddPolicy(Auth, context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = permitPerMinute,
                    Window = TimeSpan.FromMinutes(1),
                    QueueLimit = 0
                }));
        });
        return services;
    }
}
