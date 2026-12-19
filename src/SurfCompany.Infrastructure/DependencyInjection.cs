using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using SurfCompany.Application.Auth;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Infrastructure.Auth;
using SurfCompany.Application.Forecasts;
using SurfCompany.Infrastructure.Email;
using SurfCompany.Infrastructure.Forecasts;
using SurfCompany.Infrastructure.Identity;
using SurfCompany.Infrastructure.Notifications;
using SurfCompany.Infrastructure.Persistence;
using SurfCompany.Infrastructure.Storage;

namespace SurfCompany.Infrastructure;

public static class DependencyInjection
{
    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        var connectionString = configuration.GetConnectionString("Default");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("ConnectionStrings:Default não configurada.");

        services.AddDbContext<AppDbContext>(options =>
            options.UseSqlServer(connectionString, sql => sql.EnableRetryOnFailure()));
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());
        services.AddHealthChecks().AddDbContextCheck<AppDbContext>("database");

        services.AddSingleton(TimeProvider.System);
        services.AddIdentityServices();
        services.AddAuthServices(configuration);

        // Previsão: cliente HTTP da Open-Meteo com o "pacote padrão" de resiliência
        // (repete chamadas que falham, tempo limite por tentativa e disjuntor se o serviço cair).
        services.Configure<OpenMeteoOptions>(configuration.GetSection(OpenMeteoOptions.SectionName));
        services.AddHttpClient<IForecastProvider, OpenMeteoForecastProvider>(client =>
                client.DefaultRequestHeaders.UserAgent.ParseAdd("SurfCompany/1.0 (projeto de portfolio)"))
            .AddStandardResilienceHandler();

        services.Configure<CloudinaryOptions>(configuration.GetSection(CloudinaryOptions.SectionName));
        services.AddSingleton<IImageStorage, CloudinaryImageStorage>();

        if (environment.IsDevelopment())
            services.AddSingleton<IEmailSender, DevelopmentEmailSender>();
        else
            services.AddSingleton<IEmailSender, UnconfiguredEmailSender>();

        // Alerta do mar diário (desligado nos testes com SeaAlerts:Enabled=false).
        if (configuration.GetValue("SeaAlerts:Enabled", true))
            services.AddHostedService<SeaAlertWorker>();

        return services;
    }

    private static void AddIdentityServices(this IServiceCollection services)
    {
        services.AddDataProtection();
        services
            .AddIdentityCore<AppUser>(options =>
            {
                options.User.RequireUniqueEmail = true;

                options.Password.RequiredLength = 8;
                options.Password.RequireDigit = true;
                options.Password.RequireLowercase = true;
                options.Password.RequireUppercase = false;
                options.Password.RequireNonAlphanumeric = false;
                options.Password.RequiredUniqueChars = 4;

                // Proteção contra força bruta: 5 erros seguidos bloqueiam a conta por 15 minutos.
                options.Lockout.AllowedForNewUsers = true;
                options.Lockout.MaxFailedAccessAttempts = 5;
                options.Lockout.DefaultLockoutTimeSpan = TimeSpan.FromMinutes(15);
            })
            .AddEntityFrameworkStores<AppDbContext>()
            .AddErrorDescriber<PtBrIdentityErrorDescriber>()
            .AddDefaultTokenProviders();

        // Link de redefinição de senha vale por 1 hora.
        services.Configure<DataProtectionTokenProviderOptions>(o => o.TokenLifespan = TimeSpan.FromHours(1));
    }

    private static void AddAuthServices(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddOptions<JwtOptions>()
            .Bind(configuration.GetSection(JwtOptions.SectionName))
            .Validate(o => o.SigningKey.Length >= 32, "Jwt:SigningKey precisa ter pelo menos 32 caracteres (configure em user-secrets).")
            .ValidateOnStart();
        services.Configure<AppOptions>(configuration.GetSection(AppOptions.SectionName));

        services.AddSingleton<TokenService>();
        services.AddScoped<IAuthService, AuthService>();
        services.AddScoped<IAccountDeletionService, AccountDeletionService>();
    }
}
