using System.Net;
using System.Text.Json;
using Lib.Net.Http.WebPush;
using Lib.Net.Http.WebPush.Authentication;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SurfCompany.Application.Notifications;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Infrastructure.Notifications;

/// <summary>
/// Chaves VAPID: o par que identifica o Sá Surf Waves para os serviços de notificação (Apple, Google, Mozilla).
/// Configuradas por variável de ambiente (Push__PublicKey, Push__PrivateKey); a privada nunca fica em arquivo.
/// </summary>
public sealed class PushOptions
{
    public const string SectionName = "Push";

    public string? PublicKey { get; set; }
    public string? PrivateKey { get; set; }

    /// <summary>Contato exigido pelos serviços de notificação (mailto: ou https:).</summary>
    public string Subject { get; set; } = "https://sasurfwaves.vercel.app";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(PublicKey) && !string.IsNullOrWhiteSpace(PrivateKey);
}

/// <summary>
/// Entrega a notificação pelo padrão Web Push: a mensagem vai cifrada (só o aparelho lê) e assinada com a chave VAPID.
/// Endereço que responde 404/410 = o aparelho desativou ou desinstalou.
/// </summary>
public sealed class WebPushSender(HttpClient http, IOptions<PushOptions> options, ILogger<WebPushSender> logger) : IPushSender
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private readonly PushServiceClient _client = new(http)
    {
        DefaultAuthentication = new VapidAuthentication(options.Value.PublicKey, options.Value.PrivateKey)
        {
            Subject = options.Value.Subject
        }
    };

    public string? PublicKey => options.Value.PublicKey;

    public async Task<PushResult> SendAsync(PushDevice device, PushMessageDto message, CancellationToken cancellationToken)
    {
        var subscription = new PushSubscription { Endpoint = device.Endpoint };
        subscription.SetKey(PushEncryptionKeyName.P256DH, device.P256dh);
        subscription.SetKey(PushEncryptionKeyName.Auth, device.Auth);

        // Vale por 12 h: um alerta das 18h que só chegasse no dia seguinte já não ajuda.
        var push = new PushMessage(JsonSerializer.Serialize(message, Json)) { TimeToLive = 12 * 60 * 60, Urgency = PushMessageUrgency.High };
        try
        {
            await _client.RequestPushMessageDeliveryAsync(subscription, push, cancellationToken);
            return PushResult.Sent;
        }
        catch (PushServiceClientException ex) when (ex.StatusCode is HttpStatusCode.Gone or HttpStatusCode.NotFound)
        {
            return PushResult.Gone;
        }
        catch (Exception ex) when (ex is PushServiceClientException or HttpRequestException or TaskCanceledException
                                   && !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Web Push falhou");
            return PushResult.Failed;
        }
    }
}

/// <summary>Sem as chaves configuradas (ex.: testes, ambiente local): não manda nada e o botão de ativar não aparece.</summary>
public sealed class UnconfiguredPushSender : IPushSender
{
    public string? PublicKey => null;

    public Task<PushResult> SendAsync(PushDevice device, PushMessageDto message, CancellationToken cancellationToken) =>
        Task.FromResult(PushResult.Failed);
}
