using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Npgsql;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Forecasts;
using SurfCompany.Infrastructure.Persistence;
using SurfCompany.Tests.Integration.Fakes;

namespace SurfCompany.Tests.Integration;

/// <summary>
/// Sobe a API inteira em memória, com um banco exclusivo desta fábrica (nome aleatório),
/// criado pelas migrations no início e apagado no fim.
/// E-mail, armazenamento de imagens e relógio são trocados por versões controladas pelo teste.
/// No CI, a variável SURFCOMPANY_TEST_DB aponta para o Postgres do contêiner.
/// </summary>
public class ApiFactory : WebApplicationFactory<Program>, IAsyncLifetime
{
    // Chave usada só nos testes; a real fica em user-secrets / variável de ambiente.
    private const string TestSigningKey = "chave-de-teste-surfcompany-com-mais-de-32-caracteres";

    /// <summary>Chave das rotas internas só nos testes (em produção vem de variável de ambiente).</summary>
    public const string TestInternalKey = "chave-interna-de-teste";

    private readonly string _connectionString;

    public FakeEmailSender Emails { get; } = new();
    public FakeImageStorage Images { get; } = new();
    public MutableTimeProvider Clock { get; } = new();
    public FakeForecastProvider Forecasts { get; }
    public FakeWaterTemperatureProvider Water { get; } = new();

    protected virtual int AuthPermitPerMinute => 1000;
    protected virtual int SocialPermitPerMinute => 1000;
    protected virtual int UploadsPermitPerMinute => 1000;
    protected virtual int GlobalPermitPerMinute => 100_000;

    public ApiFactory()
    {
        Forecasts = new FakeForecastProvider(Clock);

        var baseConnection = Environment.GetEnvironmentVariable("SURFCOMPANY_TEST_DB")
            ?? "Host=localhost;Port=5432;Username=postgres";
        _connectionString = new NpgsqlConnectionStringBuilder(baseConnection)
        {
            Database = $"surfcompany_tests_{Guid.NewGuid():N}"
        }.ConnectionString;

        // HTTPS para o cookie "Secure" funcionar; cookies controlados manualmente em cada teste.
        ClientOptions.BaseAddress = new Uri("https://localhost");
        ClientOptions.HandleCookies = false;
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("ConnectionStrings:Default", _connectionString);
        builder.UseSetting("Jwt:SigningKey", TestSigningKey);
        builder.UseSetting("RateLimiting:AuthPermitPerMinute", AuthPermitPerMinute.ToString());
        builder.UseSetting("RateLimiting:SocialPermitPerMinute", SocialPermitPerMinute.ToString());
        builder.UseSetting("RateLimiting:UploadsPermitPerMinute", UploadsPermitPerMinute.ToString());
        builder.UseSetting("RateLimiting:GlobalPermitPerMinute", GlobalPermitPerMinute.ToString());
        builder.UseSetting("SeaAlerts:Enabled", "false"); // os testes chamam o alerta do mar direto
        builder.UseSetting("WaterTemperature:Enabled", "false"); // os testes atualizam a água direto
        builder.UseSetting("Forecast:BackgroundRefresh", "false"); // os testes chamam a atualização direto
        builder.UseSetting("Internal:SeaAlertKey", TestInternalKey);

        builder.ConfigureTestServices(services =>
        {
            services.RemoveAll<IEmailSender>();
            services.AddSingleton<IEmailSender>(Emails);
            services.RemoveAll<IImageStorage>();
            services.AddSingleton<IImageStorage>(Images);
            services.RemoveAll<TimeProvider>();
            services.AddSingleton<TimeProvider>(Clock);
            services.RemoveAll<IForecastProvider>();
            services.AddSingleton<IForecastProvider>(Forecasts);
            services.RemoveAll<IWaterTemperatureProvider>();
            services.AddSingleton<IWaterTemperatureProvider>(Water);
        });
    }

    public async Task InitializeAsync()
    {
        await using var scope = Services.CreateAsyncScope();
        var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        await db.Database.EnsureDeletedAsync();
        await db.Database.MigrateAsync();
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        await using (var scope = Services.CreateAsyncScope())
        {
            var db = scope.ServiceProvider.GetRequiredService<AppDbContext>();
            await db.Database.EnsureDeletedAsync();
        }
        await base.DisposeAsync();
    }
}
