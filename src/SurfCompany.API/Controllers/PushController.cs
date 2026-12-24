using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Notifications;

namespace SurfCompany.API.Controllers;

/// <summary>Alertas do mar no celular: ativar e desativar num aparelho (sempre da conta logada).</summary>
[ApiController]
public sealed class PushController(IPushService push, ISeaAlertService seaAlerts) : ControllerBase
{
    /// <summary>Chave pública que o navegador usa para ativar. publicKey null = notificações no celular desligadas no servidor.</summary>
    [HttpGet("api/push/public-key")]
    [ProducesResponseType<PushPublicKeyDto>(StatusCodes.Status200OK)]
    public PushPublicKeyDto PublicKey() => push.GetPublicKey();

    /// <summary>Este aparelho passa a receber os alertas do mar.</summary>
    [Authorize]
    [HttpPut("api/me/push-devices")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Subscribe(PushSubscribeRequest request, CancellationToken cancellationToken)
    {
        await push.SubscribeAsync(request, cancellationToken);
        return NoContent();
    }

    /// <summary>Manda agora, só para os meus aparelhos, um alerta de teste com a previsão real de amanhã.</summary>
    [Authorize]
    [HttpPost("api/me/push-devices/test")]
    [ProducesResponseType<PushTestResultDto>(StatusCodes.Status200OK)]
    public Task<PushTestResultDto> Test(CancellationToken cancellationToken) => seaAlerts.SendTestAsync(cancellationToken);

    /// <summary>Este aparelho para de receber.</summary>
    [Authorize]
    [HttpPost("api/me/push-devices/remove")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> Unsubscribe(PushUnsubscribeRequest request, CancellationToken cancellationToken)
    {
        await push.UnsubscribeAsync(request.Endpoint, cancellationToken);
        return NoContent();
    }
}
