using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Notifications;

namespace SurfCompany.Infrastructure.Notifications;

/// <summary>
/// Tarefa de fundo: todo dia às 6h de Brasília roda os alertas do mar de hoje ("Hoje é dia de Uaradei!", 1 metrão) e às
/// 18h os de amanhã e dos próximos dias (melhor hora, 1 metrão, "Uaradei chegando!"), mais a limpeza dos avisos velhos.
/// Um BackgroundService fica rodando junto com a API, como um "relógio" interno.
/// </summary>
public sealed class SeaAlertWorker(IServiceScopeFactory scopes, ILogger<SeaAlertWorker> logger) : BackgroundService
{
    /// <summary>6h em Brasília = 9h em UTC.</summary>
    private static readonly TimeSpan MorningUtc = TimeSpan.FromHours(9);

    /// <summary>18h em Brasília = 21h em UTC.</summary>
    private static readonly TimeSpan EveningUtc = TimeSpan.FromHours(21);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        while (!stoppingToken.IsCancellationRequested)
        {
            var wait = UntilNextRun(DateTime.UtcNow);
            var run = (DateTime.UtcNow + wait).TimeOfDay < TimeSpan.FromHours(15) ? SeaAlertRun.Morning : SeaAlertRun.Evening;
            await Task.Delay(wait, stoppingToken);
            try
            {
                // O serviço usa o banco (que vive "por pedido"), então cada rodada abre o seu próprio escopo.
                await using var scope = scopes.CreateAsyncScope();
                await scope.ServiceProvider.GetRequiredService<ISeaAlertService>().RunAsync(stoppingToken, run);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Falha no alerta do mar; tenta de novo na próxima rodada");
            }
        }
    }

    /// <summary>Quanto falta para a próxima rodada (6h ou 18h de Brasília, a que vier primeiro).</summary>
    public static TimeSpan UntilNextRun(DateTime nowUtc)
    {
        var next = new[] { MorningUtc, EveningUtc, MorningUtc + TimeSpan.FromDays(1) }
            .Select(at => nowUtc.Date + at)
            .First(at => at > nowUtc);
        return next - nowUtc;
    }
}
