using System.Globalization;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Application.Notifications;

/// <summary>O que aparece na tela do celular: título, texto e a página que abre ao tocar.</summary>
public sealed record PushMessageDto(string Title, string Body, string Url);

/// <summary>Resultado de uma entrega: Gone = o aparelho desativou (ou desinstalou) e deve ser esquecido.</summary>
public enum PushResult
{
    Sent,
    Gone,
    Failed
}

/// <summary>Quem entrega a notificação ao serviço do navegador (Apple, Google, Mozilla). Fica na Infrastructure.</summary>
public interface IPushSender
{
    /// <summary>Chave pública (VAPID) que o navegador precisa para ativar; null quando as chaves não foram configuradas.</summary>
    string? PublicKey { get; }

    Task<PushResult> SendAsync(PushDevice device, PushMessageDto message, CancellationToken cancellationToken);
}

/// <summary>Dados que o navegador entrega ao ativar as notificações.</summary>
public sealed record PushSubscribeRequest(string Endpoint, string P256dh, string Auth);

public sealed record PushUnsubscribeRequest(string Endpoint);

public sealed record PushPublicKeyDto(string? PublicKey);

public interface IPushService
{
    PushPublicKeyDto GetPublicKey();
    Task SubscribeAsync(PushSubscribeRequest request, CancellationToken cancellationToken);
    Task UnsubscribeAsync(string endpoint, CancellationToken cancellationToken);

    /// <summary>
    /// Manda uma notificação para todos os aparelhos da pessoa (os que desativaram são apagados).
    /// Devolve em quantos aparelhos foi entregue.
    /// </summary>
    Task<int> SendToUserAsync(Guid userId, PushMessageDto message, CancellationToken cancellationToken);
}

/// <summary>Resultado do "Enviar teste": em quantos aparelhos chegou, ou por que não deu.</summary>
public sealed record PushTestResultDto(int Sent, string? Problem);

public sealed class PushService(IAppDbContext db, ICurrentUser currentUser, IPushSender sender, TimeProvider clock,
    ILogger<PushService> logger) : IPushService
{
    /// <summary>Limite de aparelhos por pessoa (celular, tablet, computador...): os mais velhos saem.</summary>
    public const int MaxDevicesPerUser = 5;

    public PushPublicKeyDto GetPublicKey() => new(sender.PublicKey);

    public async Task SubscribeAsync(PushSubscribeRequest request, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var now = clock.GetUtcNow().UtcDateTime;
        var existing = await db.PushDevices.FirstOrDefaultAsync(d => d.Endpoint == request.Endpoint, cancellationToken);
        if (existing is not null) existing.Renew(me, request.P256dh, request.Auth, now);
        else db.PushDevices.Add(new PushDevice(me, request.Endpoint, request.P256dh, request.Auth, now));
        await db.SaveChangesAsync(cancellationToken);

        var old = await db.PushDevices.Where(d => d.UserId == me).OrderByDescending(d => d.CreatedAtUtc)
            .Skip(MaxDevicesPerUser).ToListAsync(cancellationToken);
        if (old.Count == 0) return;
        db.PushDevices.RemoveRange(old);
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task UnsubscribeAsync(string endpoint, CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        await db.PushDevices.Where(d => d.UserId == me && d.Endpoint == endpoint).ExecuteDeleteAsync(cancellationToken);
    }

    public async Task<int> SendToUserAsync(Guid userId, PushMessageDto message, CancellationToken cancellationToken)
    {
        if (sender.PublicKey is null) return 0;
        var devices = await db.PushDevices.Where(d => d.UserId == userId).ToListAsync(cancellationToken);
        var sent = 0;
        foreach (var device in devices)
        {
            var result = await sender.SendAsync(device, message, cancellationToken);
            if (result == PushResult.Sent) sent++;
            else if (result == PushResult.Gone) db.PushDevices.Remove(device);
            else logger.LogWarning("Notificação não entregue para um aparelho de {User}", userId);
        }
        await db.SaveChangesAsync(cancellationToken);
        return sent;
    }
}

/// <summary>
/// Junta os alertas do mar de uma rodada numa notificação só: o mais importante na frente
/// (Hoje é dia de Uaradei → Passou de 1 metrão → Uaradei chegando → o diário) e "+ N alertas" no fim.
/// </summary>
public static class SeaAlertPush
{
    private static readonly SeaAlertKind[] Priority =
        [SeaAlertKind.UaradeiToday, SeaAlertKind.OverOneMeter, SeaAlertKind.UaradeiComing, SeaAlertKind.BestOfDay];

    private static readonly CultureInfo PtBr = CultureInfo.GetCultureInfo("pt-BR");

    /// <summary>Com 0,4 m ou menos (como aparece no app), o alerta avisa que o mar pode estar flat.</summary>
    public const double FlatM = 0.4;

    public static bool IsFlat(double waveHeightM) => Math.Round(waveHeightM, 1) <= FlatM;

    /// <summary>Abaixo disso o alerta diz "vento fraco" no lugar de terral/cruzado/maral (a direção quase não importa).</summary>
    public const double WeakWindKmh = 5;

    public static bool IsWeakWind(double? windSpeedKmh) => windSpeedKmh is < WeakWindKmh;

    public static PushMessageDto? Compose(IReadOnlyList<(SeaAlertKind Kind, NextGoodDayDto Pick)> alerts, DateTime nowUtc)
    {
        if (alerts.Count == 0) return null;
        var (kind, pick) = alerts.OrderBy(a => Array.IndexOf(Priority, a.Kind)).First();

        var title = kind switch
        {
            SeaAlertKind.UaradeiToday => "Hoje é dia de Uaradei! ☀️",
            SeaAlertKind.OverOneMeter => "Passou de 1 metrão!",
            SeaAlertKind.UaradeiComing => "Uaradei chegando! ☀️",
            _ => "Alerta do mar 🌊",
        };
        var flatSea = IsFlat(pick.WaveHeightM);
        // Mar flat com vento fraco: fala só do flat. Vento fraco com onda: "vento fraco". Senão, o tipo do vento.
        var wind = IsWeakWind(pick.WindSpeedKmh) ? (flatSea ? "" : " e vento fraco") : pick.WindKind switch
        {
            WindKind.Terral => " e vento terral",
            WindKind.Cruzado => " e vento cruzado",
            WindKind.Maral => " e vento maral",
            _ => "",
        };
        var sunny = kind is SeaAlertKind.UaradeiToday or SeaAlertKind.UaradeiComing ? ", com muito sol" : "";
        var flat = flatSea ? " O mar pode estar flat." : "";
        var more = alerts.Count > 1 ? $" + {alerts.Count - 1} {(alerts.Count == 2 ? "alerta" : "alertas")}" : "";
        var body = $"{When(pick.TimeUtc, nowUtc)} {pick.SpotName} deve ter {pick.WaveHeightM.ToString("0.0", PtBr)} m{wind}{sunny}.{flat}{more}";

        // Um alerta só: abre o mapa naquele pico e hora. Vários: abre a lista de avisos.
        var url = alerts.Count == 1
            ? $"/?spot={Uri.EscapeDataString(pick.SpotSlug)}&hora={Uri.EscapeDataString(pick.TimeUtc.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture))}"
            : "/notificacoes";
        return new PushMessageDto(title, body, url);
    }

    /// <summary>"Hoje às 9h", "Amanhã às 7h", "Sáb às 8h" (horário de Brasília).</summary>
    public static string When(DateTime timeUtc, DateTime nowUtc)
    {
        var local = timeUtc + SurfSummaryCalculator.BrazilOffset;
        var day = DateOnly.FromDateTime(local);
        var today = SurfSummaryCalculator.LocalDate(nowUtc);
        var prefix = day == today ? "Hoje"
            : day == today.AddDays(1) ? "Amanhã"
            : PtBr.TextInfo.ToTitleCase(PtBr.DateTimeFormat.GetAbbreviatedDayName(local.DayOfWeek).TrimEnd('.'));
        var hour = local.Minute == 0 ? $"{local.Hour}h" : local.ToString("H:mm", PtBr);
        return $"{prefix} às {hour}";
    }
}
