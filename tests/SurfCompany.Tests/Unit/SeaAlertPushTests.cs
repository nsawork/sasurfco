using SurfCompany.Application.Notifications;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Common;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Tests.Unit;

public sealed class SeaAlertPushTests
{
    // Agora: qua 23/12, 18h em Brasília (21h UTC).
    private static readonly DateTime Now = new(2026, 12, 23, 21, 0, 0, DateTimeKind.Utc);

    private static NextGoodDayDto Pick(string spot, int dayOffset, int localHour, double height, WindKind? wind = WindKind.Terral,
        double windKmh = 12) =>
        new(spot.ToLowerInvariant(), spot, new DateTime(2026, 12, 23 + dayOffset, localHour + 3, 0, 0, DateTimeKind.Utc), height, wind, windKmh);

    [Fact]
    public void Um_alerta_so_mostra_ele_e_abre_o_pico_naquela_hora()
    {
        var message = SeaAlertPush.Compose([(SeaAlertKind.OverOneMeter, Pick("Itamambuca", 1, 7, 1.2))], Now)!;
        Assert.Equal("Passou de 1 metrão!", message.Title);
        Assert.Equal("Amanhã às 7h Itamambuca deve ter 1,2 m e vento terral.", message.Body);
        Assert.StartsWith("/?spot=itamambuca&hora=2026-12-24T10%3A00%3A00Z", message.Url);
    }

    [Fact]
    public void Varios_alertas_viram_uma_notificacao_com_o_mais_importante_na_frente()
    {
        var message = SeaAlertPush.Compose(
        [
            (SeaAlertKind.BestOfDay, Pick("Maresias", 1, 8, 0.9)),
            (SeaAlertKind.UaradeiComing, Pick("Maresias", 3, 8, 0.9)),
            (SeaAlertKind.OverOneMeter, Pick("Tombo", 1, 9, 1.1, WindKind.Maral)),
        ], Now)!;
        Assert.Equal("Passou de 1 metrão!", message.Title);
        Assert.Equal("Amanhã às 9h Tombo deve ter 1,1 m e vento maral. + 2 alertas", message.Body);
        Assert.Equal("/notificacoes", message.Url);
    }

    [Fact]
    public void Uaradei_fala_do_sol_e_do_dia_da_semana()
    {
        var message = SeaAlertPush.Compose([(SeaAlertKind.UaradeiComing, Pick("Maresias", 3, 8, 0.9))], Now)!;
        Assert.Equal("Uaradei chegando! ☀️", message.Title);
        Assert.Equal("Sáb às 8h Maresias deve ter 0,9 m e vento terral, com muito sol.", message.Body);
    }

    [Fact]
    public void Hoje_e_dia_de_Uaradei_de_manha()
    {
        var morning = new DateTime(2026, 12, 24, 9, 0, 0, DateTimeKind.Utc); // 6h em Brasília
        var message = SeaAlertPush.Compose([(SeaAlertKind.UaradeiToday, Pick("Tombo", 1, 9, 1.0, null))], morning)!;
        Assert.Equal("Hoje é dia de Uaradei! ☀️", message.Title);
        Assert.Equal("Hoje às 9h Tombo deve ter 1,0 m, com muito sol.", message.Body);
    }

    [Fact]
    public void Com_0_4_m_ou_menos_avisa_que_pode_estar_flat()
    {
        var flat = SeaAlertPush.Compose([(SeaAlertKind.BestOfDay, Pick("Maresias", 1, 8, 0.4))], Now)!;
        Assert.Equal("Amanhã às 8h Maresias deve ter 0,4 m e vento terral. O mar pode estar flat.", flat.Body);
        var notFlat = SeaAlertPush.Compose([(SeaAlertKind.BestOfDay, Pick("Maresias", 1, 8, 0.5))], Now)!;
        Assert.DoesNotContain("flat", notFlat.Body);
    }

    [Fact]
    public void Vento_abaixo_de_5_vira_vento_fraco_e_com_mar_flat_fala_so_do_flat()
    {
        var weak = SeaAlertPush.Compose([(SeaAlertKind.BestOfDay, Pick("Maresias", 1, 8, 0.8, windKmh: 4))], Now)!;
        Assert.Equal("Amanhã às 8h Maresias deve ter 0,8 m e vento fraco.", weak.Body);
        var flatWeak = SeaAlertPush.Compose([(SeaAlertKind.BestOfDay, Pick("Maresias", 1, 8, 0.3, windKmh: 4))], Now)!;
        Assert.Equal("Amanhã às 8h Maresias deve ter 0,3 m. O mar pode estar flat.", flatWeak.Body);
        var flatWindy = SeaAlertPush.Compose([(SeaAlertKind.BestOfDay, Pick("Maresias", 1, 8, 0.3, WindKind.Maral, 15))], Now)!;
        Assert.Equal("Amanhã às 8h Maresias deve ter 0,3 m e vento maral. O mar pode estar flat.", flatWindy.Body);
    }

    [Fact]
    public void Sem_alerta_nao_tem_notificacao()
    {
        Assert.Null(SeaAlertPush.Compose([], Now));
    }

    [Fact]
    public void Aparelho_precisa_de_endereco_https_e_das_chaves()
    {
        Assert.Throws<DomainException>(() => new PushDevice(Guid.NewGuid(), "http://exemplo.com/x", "k", "a", Now));
        Assert.Throws<DomainException>(() => new PushDevice(Guid.NewGuid(), "https://web.push.apple.com/x", "", "a", Now));
        var ok = new PushDevice(Guid.NewGuid(), "https://web.push.apple.com/x", "k", "a", Now);
        Assert.Equal("https://web.push.apple.com/x", ok.Endpoint);
    }
}
