using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Notifications;

namespace SurfCompany.API.Controllers;

/// <summary>Os meus avisos. Sempre de quem está logado (o usuário vem do token, nunca de um parâmetro).</summary>
[ApiController]
[Authorize]
public sealed class NotificationsController(INotificationService notifications) : ControllerBase
{
    /// <summary>Avisos mais recentes (curtidas na mesma sessão chegam juntas) e quantos ainda não foram lidos.</summary>
    [HttpGet("api/me/notifications")]
    [ProducesResponseType<NotificationListDto>(StatusCodes.Status200OK)]
    public Task<NotificationListDto> List(CancellationToken cancellationToken) =>
        notifications.ListMineAsync(cancellationToken);

    /// <summary>Só o número de não lidos (o botão pergunta isso de tempos em tempos).</summary>
    [HttpGet("api/me/notifications/unread-count")]
    [ProducesResponseType<UnreadCountDto>(StatusCodes.Status200OK)]
    public Task<UnreadCountDto> UnreadCount(CancellationToken cancellationToken) =>
        notifications.CountUnreadAsync(cancellationToken);

    /// <summary>Marca todos como lidos.</summary>
    [HttpPost("api/me/notifications/read-all")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    public async Task<IActionResult> ReadAll(CancellationToken cancellationToken)
    {
        await notifications.MarkAllReadAsync(cancellationToken);
        return NoContent();
    }
}
