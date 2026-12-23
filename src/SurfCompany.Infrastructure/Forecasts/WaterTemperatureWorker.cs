using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Forecasts;

namespace SurfCompany.Infrastructure.Forecasts;

/// <summary>
/// Tarefa de fundo: logo depois de a API subir e depois a cada hora confere a temperatura da água por satélite.
/// O serviço só busca de novo os picos cuja medida passou de 12 h, então na prática são duas buscas por dia.
/// </summary>
public sealed class WaterTemperatureWorker(IServiceScopeFactory scopes, ILogger<WaterTemperatureWorker> logger) : BackgroundService
{
    private static readonly TimeSpan FirstRunAfter = TimeSpan.FromSeconds(30);
    private static readonly TimeSpan CheckEvery = TimeSpan.FromHours(1);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(FirstRunAfter, stoppingToken);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                var updated = await scope.ServiceProvider.GetRequiredService<IWaterTemperatureService>().RefreshAsync(stoppingToken);
                if (updated > 0) logger.LogInformation("Temperatura da água atualizada em {Count} pico(s)", updated);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Falha ao atualizar a temperatura da água; tenta de novo na próxima hora");
            }
            await Task.Delay(CheckEvery, stoppingToken);
        }
    }
}
