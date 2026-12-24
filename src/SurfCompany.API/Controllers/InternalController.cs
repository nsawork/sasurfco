using System.Security.Cryptography;
using System.Text;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Notifications;

namespace SurfCompany.API.Controllers;

/// <summary>
/// Rotas internas, chamadas por tarefas automáticas (não pelo site). Protegidas por uma chave secreta no cabeçalho
/// X-Internal-Key, configurada em Internal__SeaAlertKey (variável de ambiente). Sem chave configurada, ficam fechadas.
/// </summary>
[ApiController]
[ApiExplorerSettings(IgnoreApi = true)] // fora da documentação pública
public sealed class InternalController(ISeaAlertService seaAlerts, IConfiguration configuration) : ControllerBase
{
    /// <summary>
    /// Alerta do mar de amanhã + limpeza dos avisos velhos. Em produção a API "dorme" sem visitas, então em vez do
    /// relógio interno (SeaAlertWorker) quem chama é o agendamento do GitHub Actions: às 18h de Brasília (rodada da noite,
    /// avisos de amanhã e dos próximos dias) e às 6h com ?run=morning (avisos de hoje).
    /// Pode ser chamada de novo no mesmo dia sem duplicar avisos.
    /// </summary>
    [HttpPost("internal/sea-alerts")]
    public async Task<IActionResult> RunSeaAlerts([FromHeader(Name = "X-Internal-Key")] string? key, [FromQuery] string? run,
        CancellationToken cancellationToken)
    {
        if (!KeyMatches(key, configuration["Internal:SeaAlertKey"])) return Unauthorized();
        var which = string.Equals(run, "morning", StringComparison.OrdinalIgnoreCase) ? SeaAlertRun.Morning : SeaAlertRun.Evening;
        var created = await seaAlerts.RunAsync(cancellationToken, which);
        return Ok(new { created });
    }

    /// <summary>Compara em tempo constante (não dá para descobrir a chave medindo quanto a resposta demora).</summary>
    private static bool KeyMatches(string? given, string? expected) =>
        !string.IsNullOrEmpty(expected) && given is not null
        && CryptographicOperations.FixedTimeEquals(Encoding.UTF8.GetBytes(given), Encoding.UTF8.GetBytes(expected));
}
