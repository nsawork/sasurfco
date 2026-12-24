using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using SurfCompany.Application.Auth;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Infrastructure.Auth;
using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Notifications;
using SurfCompany.Infrastructure.Email;
using SurfCompany.Infrastructure.Forecasts;
using SurfCompany.Infrastructure.Identity;
using SurfCompany.Infrastructure.Notifications;
using SurfCompany.Infrastructure.Persistence;
using SurfCompany.Infrastructure.Storage;

namespace SurfCompany.Infrastructure;

public static class DependencyInjection
{
    /// <summary>Aplica as migrations pendentes no banco (usado ao subir em produção). Repete se o banco estiver acordando.</summary>
    public static async Task MigrateDatabaseAsync(this IServiceProvider services)
    {
        await using var scope = services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<AppDbContext>().Database.MigrateAsync();
    }

    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services, IConfiguration configuration, IHostEnvironment environment)
    {
        var connectionString = configuration.GetConnectionString("Default");
        if (string.IsNullOrWhiteSpace(connectionString))
            throw new InvalidOperationException("ConnectionStrings:Default não configurada.");

        services.AddDbContext<AppDbContext>(options =>
            options.UseNpgsql(connectionString, npgsql => npgsql.EnableRetryOnFailure()));
        services.AddScoped<IAppDbContext>(sp => sp.GetRequiredService<AppDbContext>());
        services.AddHealthChecks().AddDbContextCheck<AppDbContext>("database");

        services.AddSingleton(TimeProvider.System);
        services.AddIdentityServices();
        services.AddAuthServices(configuration);

        // Previsão: cliente HTTP da Open-Meteo com o "pacote padrão" de resiliência
        // (repete chamadas que falham, tempo limite por tentativa e disjuntor se o serviço cair).
        services.Configure<OpenMeteoOptions>(configuration.GetSection(OpenMeteoOptions.SectionName));
        // Mais paciência que o padrão (10 s por tentativa, 30 s no total): a busca roda em segundo plano, com as 27 praias
        // numa resposta só (grande para o Render grátis), e o endereço do Render, dividido com outros sites, às vezes
        // recebe "429 muitos pedidos". Com 30 s a atualização sempre desistia antes de terminar.
        services.AddHttpClient<IForecastProvider, OpenMeteoForecastProvider>(client =>
                client.DefaultRequestHeaders.UserAgent.ParseAdd("SurfCompany/1.0 (projeto de portfolio)"))
            .AddStandardResilienceHandler(o =>
            {
                o.AttemptTimeout.Timeout = TimeSpan.FromSeconds(60);
                o.TotalRequestTimeout.Timeout = TimeSpan.FromMinutes(4);
                o.Retry.MaxRetryAttempts = 5;
                o.Retry.Delay = TimeSpan.FromSeconds(5);
                o.CircuitBreaker.SamplingDuration = TimeSpan.FromMinutes(2); // precisa ser pelo menos o dobro da tentativa
            });

        services.Configure<CloudinaryOptions>(configuration.GetSection(CloudinaryOptions.SectionName));
        services.AddSingleton<IImageStorage, CloudinaryImageStorage>();

        // E-mail: EmailJS quando configurado (produção no Render grátis, que bloqueia SMTP; envia pelo Gmail do app
        // via HTTPS); senão SMTP de verdade; senão, no PC o link vai para o log e fora dele o pedido é ignorado
        // com um erro no log (o link nunca é registrado fora do desenvolvimento).
        services.Configure<EmailJsOptions>(configuration.GetSection(EmailJsOptions.SectionName));
        services.Configure<SmtpOptions>(configuration.GetSection(SmtpOptions.SectionName));
        if (configuration.GetSection(EmailJsOptions.SectionName).Get<EmailJsOptions>() is { IsConfigured: true })
            services.AddHttpClient<IEmailSender, EmailJsEmailSender>(client =>
            {
                client.BaseAddress = new Uri("https://api.emailjs.com/");
                client.Timeout = TimeSpan.FromSeconds(15);
            });
        else if (configuration.GetSection(SmtpOptions.SectionName).Get<SmtpOptions>() is { IsConfigured: true })
            services.AddSingleton<IEmailSender, SmtpEmailSender>();
        else if (environment.IsDevelopment())
            services.AddSingleton<IEmailSender, DevelopmentEmailSender>();
        else
            services.AddSingleton<IEmailSender, UnconfiguredEmailSender>();

        // Previsão atualizada em segundo plano a cada 10 min (desligado nos testes com Forecast:BackgroundRefresh=false).
        if (configuration.GetValue("Forecast:BackgroundRefresh", true))
            services.AddHostedService<ForecastRefreshWorker>();

        // Temperatura da água por satélite (NASA MUR via NOAA): cliente HTTP com resiliência e relógio que atualiza
        // duas vezes ao dia (desligado nos testes com WaterTemperature:Enabled=false).
        services.Configure<WaterTemperatureOptions>(configuration.GetSection(WaterTemperatureOptions.SectionName));
        var water = configuration.GetSection(WaterTemperatureOptions.SectionName).Get<WaterTemperatureOptions>() ?? new WaterTemperatureOptions();
        services.AddHttpClient<IWaterTemperatureProvider, MurWaterTemperatureProvider>(client =>
            {
                client.BaseAddress = new Uri(water.BaseUrl);
                client.DefaultRequestHeaders.UserAgent.ParseAdd("SurfCompany/1.0 (projeto de portfolio)");
            })
            .AddStandardResilienceHandler();
        if (water.Enabled)
            services.AddHostedService<WaterTemperatureWorker>();

        // Alerta do mar diário (desligado nos testes com SeaAlerts:Enabled=false).
        if (configuration.GetValue("SeaAlerts:Enabled", true))
            services.AddHostedService<SeaAlertWorker>();

        // Alerta do mar no celular (Web Push). Sem as chaves VAPID, não manda nada.
        services.Configure<PushOptions>(configuration.GetSection(PushOptions.SectionName));
        if (configuration.GetSection(PushOptions.SectionName).Get<PushOptions>() is { IsConfigured: true })
            services.AddHttpClient<IPushSender, WebPushSender>(client => client.Timeout = TimeSpan.FromSeconds(30));
        else
            services.AddSingleton<IPushSender, UnconfiguredPushSender>();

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
