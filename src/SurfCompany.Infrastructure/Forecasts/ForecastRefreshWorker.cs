using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Forecasts;

namespace SurfCompany.Infrastructure.Forecasts;

/// <summary>
/// Tarefa de fundo: a cada 10 min atualiza a previsão dos picos que passaram de 1 h. Assim quem abre o app recebe
/// na hora a previsão guardada e nunca espera a busca das 27 praias (antes o 1º visitante de cada hora esperava).
/// Só roda com a API acordada; quem mantém acordada é o monitor externo no /ping.
/// </summary>
public sealed class ForecastRefreshWorker(IServiceScopeFactory scopes, ILogger<ForecastRefreshWorker> logger) : BackgroundService
{
    private static readonly TimeSpan FirstRunAfter = TimeSpan.FromSeconds(10);
    private static readonly TimeSpan CheckEvery = TimeSpan.FromMinutes(10);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await Task.Delay(FirstRunAfter, stoppingToken);
        while (!stoppingToken.IsCancellationRequested)
        {
            try
            {
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<IForecastService>().RefreshAllSpotsAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Falha ao atualizar a previsão em segundo plano; tenta de novo em 10 min");
            }
            await Task.Delay(CheckEvery, stoppingToken);
        }
    }
}
