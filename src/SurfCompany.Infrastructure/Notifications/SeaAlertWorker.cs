using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Notifications;

namespace SurfCompany.Infrastructure.Notifications;

/// <summary>
/// Tarefa de fundo: todo dia às 18h de Brasília roda o alerta do mar (avisos de amanhã) e a limpeza dos avisos velhos.
/// Um BackgroundService fica rodando junto com a API, como um "relógio" interno.
/// </summary>
public sealed class SeaAlertWorker(IServiceScopeFactory scopes, ILogger<SeaAlertWorker> logger) : BackgroundService
{
    /// <summary>18h em Brasília = 21h em UTC.</summary>
    private static readonly TimeSpan RunAtUtc = TimeSpan.FromHours(21);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            await Task.Delay(UntilNextRun(DateTime.UtcNow), stoppingToken);
            try
            {
                // O serviço usa o banco (que vive "por pedido"), então cada rodada abre o seu próprio escopo.
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<ISeaAlertService>().RunAsync(stoppingToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Falha no alerta do mar; tenta de novo amanhã");
            }
        }
    }

    public static TimeSpan UntilNextRun(DateTime nowUtc)
    {
        var next = nowUtc.Date + RunAtUtc;
        if (next <= nowUtc) next = next.AddDays(1);
        return next - nowUtc;
    }
}
