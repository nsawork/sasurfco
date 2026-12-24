using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Application.Notifications;

/// <summary>Qual rodada: a da noite (18h, avisos de amanhã e dos próximos dias) ou a da manhã (6h, avisos de hoje).</summary>
public enum SeaAlertRun
{
    Evening,
    Morning
}

public interface ISeaAlertService
{
    /// <summary>Cria os alertas do mar da rodada e limpa avisos velhos. Devolve quantos alertas foram criados.</summary>
    Task<int> RunAsync(CancellationToken cancellationToken, SeaAlertRun run = SeaAlertRun.Evening);

    /// <summary>
    /// "Enviar teste": manda para os aparelhos de quem está logado um alerta com a previsão real de amanhã (a melhor
    /// hora nas favoritas, mesmo que o mar não passe nas regras). Não cria aviso no sino.
    /// </summary>
    Task<PushTestResultDto> SendTestAsync(CancellationToken cancellationToken);
}

/// <summary>
/// Alertas do mar, para cada surfista com praias favoritas. Todos mostram pico, hora, altura e vento:
/// <list type="bullet">
/// <item>Rodada da noite (18h): a melhor hora de amanhã pelo "mar ideal" (o mesmo cálculo do resumo); "Passou de 1
/// metrão!" se amanhã passar de 1 m; "Uaradei chegando!" se daqui a 2 ou 3 dias vier muito sol com ondas boas.</item>
/// <item>Rodada da manhã (6h): "Hoje é dia de Uaradei!" e "Passou de 1 metrão!" de hoje.</item>
/// </list>
/// Sem hora que se encaixe, aquele aviso não sai. Cada aviso sai no máximo uma vez para o mesmo dia de mar, então
/// rodar de novo (ou o 1 metrão de amanhã visto de novo na manhã seguinte) não duplica.
/// </summary>
public sealed class SeaAlertService(IAppDbContext db, IForecastService forecasts, IPushService push, ICurrentUser currentUser,
    TimeProvider clock, ILogger<SeaAlertService> logger) : ISeaAlertService
{
    /// <summary>Avisos mais velhos que isso são apagados.</summary>
    public const int RetentionDays = 90;

    /// <summary>Dias de previsão lidos: hoje até daqui a 3 dias (o "Uaradei chegando" olha 2 e 3 dias à frente).</summary>
    private const int ForecastDays = 4;

    /// <summary>Para quem ainda não tem "mar ideal" (menos de 3 sessões com previsão): ondas de 0,8 a 1,5 m.</summary>
    public static readonly IdealSeaDto DefaultIdeal = new(0.8, 1.5, 0, 0, 0, null, 0);

    public async Task<int> RunAsync(CancellationToken cancellationToken, SeaAlertRun run = SeaAlertRun.Evening)
    {
        var now = clock.GetUtcNow().UtcDateTime;
        await db.Notifications.Where(n => n.CreatedAtUtc < now.AddDays(-RetentionDays)).ExecuteDeleteAsync(cancellationToken);

        var today = SurfSummaryCalculator.LocalDate(now);
        var todayStartUtc = DateTime.SpecifyKind(today.ToDateTime(TimeOnly.MinValue) - SurfSummaryCalculator.BrazilOffset, DateTimeKind.Utc);

        var favorites = await db.FavoriteSpots.AsNoTracking()
            .Join(db.SurfSpots, f => f.SpotId, s => s.Id, (f, s) => new { f.UserId, s.Slug, s.Name })
            .ToListAsync(cancellationToken);

        // Avisos já dados (dos últimos dias): quem, qual aviso, para que dia de mar. O diário continua "um por dia".
        var recent = await db.Notifications.AsNoTracking()
            .Where(n => n.Type == NotificationType.SeaAlert && n.CreatedAtUtc >= todayStartUtc.AddDays(-ForecastDays))
            .Select(n => new { n.RecipientId, n.AlertKind, n.TargetTimeUtc, n.CreatedAtUtc })
            .ToListAsync(cancellationToken);
        var dailyDoneToday = recent.Where(n => n.AlertKind == SeaAlertKind.BestOfDay && n.CreatedAtUtc >= todayStartUtc)
            .Select(n => n.RecipientId).ToHashSet();
        var given = recent.Where(n => n.TargetTimeUtc is not null)
            .Select(n => (n.RecipientId, n.AlertKind, SurfSummaryCalculator.LocalDate(n.TargetTimeUtc!.Value))).ToHashSet();

        // A previsão de cada praia é buscada uma vez só, mesmo que muita gente tenha ela como favorita.
        var hoursBySpot = new Dictionary<string, IReadOnlyList<ForecastHourDto>>();
        async Task<IReadOnlyList<ForecastHourDto>> HoursAsync(string slug)
        {
            if (hoursBySpot.TryGetValue(slug, out var cached)) return cached;
            IReadOnlyList<ForecastHourDto> hours;
            try
            {
                hours = (await forecasts.GetSpotForecastAsync(slug, ForecastDays, cancellationToken)).Hours;
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Alerta do mar: sem previsão para {Spot}", slug);
                hours = [];
            }
            return hoursBySpot[slug] = hours;
        }

        var created = 0;
        var createdByUser = new Dictionary<Guid, List<(SeaAlertKind, NextGoodDayDto)>>();
        foreach (var user in favorites.GroupBy(f => f.UserId))
        {
            var all = new List<(string Slug, string Name, ForecastHourDto Hour)>();
            foreach (var spot in user) all.AddRange((await HoursAsync(spot.Slug)).Select(h => (spot.Slug, spot.Name, h)));
            List<(string, string, ForecastHourDto)> On(DateOnly day) =>
                all.Where(x => SurfSummaryCalculator.LocalDate(x.Hour.TimeUtc) == day && x.Hour.TimeUtc > now).ToList();

            IdealSeaDto? ideal = null;
            async Task<IdealSeaDto> IdealAsync() => ideal ??= await IdealSeaAsync(user.Key, cancellationToken) ?? DefaultIdeal;

            void Add(SeaAlertKind kind, NextGoodDayDto? pick)
            {
                if (pick is null || !given.Add((user.Key, kind, SurfSummaryCalculator.LocalDate(pick.TimeUtc)))) return;
                db.Notifications.Add(Notification.SeaAlert(user.Key, pick.SpotSlug, pick.TimeUtc, pick.WaveHeightM, pick.WindKind, now, kind,
                    pick.WindSpeedKmh));
                created++;
                if (!createdByUser.TryGetValue(user.Key, out var mine)) createdByUser[user.Key] = mine = [];
                mine.Add((kind, pick));
            }

            if (run == SeaAlertRun.Morning)
            {
                Add(SeaAlertKind.UaradeiToday, SeaAlertRules.Uaradei(await IdealAsync(), On(today)));
                Add(SeaAlertKind.OverOneMeter, SeaAlertRules.OverOneMeter(On(today)));
                continue;
            }

            var tomorrow = today.AddDays(1);
            if (!dailyDoneToday.Contains(user.Key))
                Add(SeaAlertKind.BestOfDay, SurfSummaryCalculator.PickNextGoodDay(await IdealAsync(), On(tomorrow)));
            Add(SeaAlertKind.OverOneMeter, SeaAlertRules.OverOneMeter(On(tomorrow)));
            // Só o primeiro dia de Uaradei que vem pela frente (2 ou 3 dias), para não avisar dois de uma vez.
            var coming = SeaAlertRules.Uaradei(await IdealAsync(), On(today.AddDays(2)))
                ?? SeaAlertRules.Uaradei(await IdealAsync(), On(today.AddDays(3)));
            Add(SeaAlertKind.UaradeiComing, coming);
        }

        await db.SaveChangesAsync(cancellationToken);
        logger.LogInformation("Alerta do mar ({Run}): {Count} aviso(s)", run, created);

        // Uma notificação no celular por pessoa por rodada, juntando os alertas dela. Falha aqui não desfaz os avisos.
        foreach (var (userId, alerts) in createdByUser)
        {
            if (SeaAlertPush.Compose(alerts, now) is not { } message) continue;
            try
            {
                await push.SendToUserAsync(userId, message, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Alerta do mar: notificação no celular falhou para {User}", userId);
            }
        }
        return created;
    }

    public async Task<PushTestResultDto> SendTestAsync(CancellationToken cancellationToken)
    {
        var me = currentUser.RequireUserId();
        var now = clock.GetUtcNow().UtcDateTime;
        if (!await db.PushDevices.AnyAsync(d => d.UserId == me, cancellationToken))
            return new PushTestResultDto(0, "Ative as notificações neste celular primeiro.");

        var spots = await db.FavoriteSpots.AsNoTracking().Where(f => f.UserId == me)
            .Join(db.SurfSpots, f => f.SpotId, s => s.Id, (f, s) => new { s.Slug, s.Name })
            .ToListAsync(cancellationToken);
        if (spots.Count == 0) return new PushTestResultDto(0, "Marque uma praia favorita (★) para o teste usar a previsão dela.");

        var tomorrow = SurfSummaryCalculator.LocalDate(now).AddDays(1);
        var hours = new List<(string Slug, string Name, ForecastHourDto Hour)>();
        foreach (var spot in spots)
        {
            try
            {
                hours.AddRange((await forecasts.GetSpotForecastAsync(spot.Slug, 2, cancellationToken)).Hours
                    .Where(h => SurfSummaryCalculator.LocalDate(h.TimeUtc) == tomorrow)
                    .Select(h => (spot.Slug, spot.Name, h)));
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Teste de notificação: sem previsão para {Spot}", spot.Slug);
            }
        }

        // A hora que o alerta de verdade escolheria; se o mar não passa na regra, a maior onda de dia (6h às 17h).
        var ideal = await IdealSeaAsync(me, cancellationToken) ?? DefaultIdeal;
        var pick = SurfSummaryCalculator.PickNextGoodDay(ideal, hours)
            ?? hours.Where(x => x.Hour.WaveHeightM is not null && (x.Hour.TimeUtc + SurfSummaryCalculator.BrazilOffset).Hour is >= 6 and <= 17)
                .OrderByDescending(x => x.Hour.WaveHeightM).ThenBy(x => x.Hour.TimeUtc)
                .Select(x => new NextGoodDayDto(x.Slug, x.Name, x.Hour.TimeUtc, x.Hour.WaveHeightM!.Value, x.Hour.WindKind, x.Hour.WindSpeedKmh))
                .FirstOrDefault();
        if (pick is null) return new PushTestResultDto(0, "Sem previsão de amanhã para as suas favoritas agora. Tente de novo mais tarde.");

        var message = SeaAlertPush.Compose([(SeaAlertKind.BestOfDay, pick)], now)!;
        var sent = await push.SendToUserAsync(me, message with { Title = $"{message.Title} (teste)" }, cancellationToken);
        return sent > 0 ? new PushTestResultDto(sent, null) : new PushTestResultDto(0, "Não foi possível entregar. Desative e ative de novo neste celular.");
    }

    /// <summary>O mar ideal da pessoa, pelas condições guardadas nas sessões dela (null se ainda não dá para saber).</summary>
    private async Task<IdealSeaDto?> IdealSeaAsync(Guid userId, CancellationToken cancellationToken)
    {
        var rows = await db.SurfSessions.AsNoTracking().Where(s => s.UserId == userId && s.Conditions != null)
            .Select(s => new { s.Id, s.StartedAtUtc, s.DurationMinutes, s.Conditions })
            .ToListAsync(cancellationToken);
        return SurfSummaryCalculator.IdealSea(rows
            .Select(r => new SummarySession(r.Id, "", "", r.StartedAtUtc, r.DurationMinutes, r.Conditions, []))
            .ToList());
    }
}
