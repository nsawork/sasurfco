using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Notifications;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Infrastructure.Notifications;

namespace SurfCompany.Tests.Unit;

public sealed class SeaAlertRulesTests
{
    // 24/12 em Brasília (UTC-3): a hora local h é h+3 em UTC.
    private static DateTime Local(int hour) => new DateTime(2026, 12, 24, 3, 0, 0, DateTimeKind.Utc).AddHours(hour);

    private static ForecastHourDto Hour(int localHour, double height, WindKind wind = WindKind.Terral, double windKmh = 12,
        double rain = 5, int code = 0) =>
        new(Local(localHour), height, 9, 150, height, 10, 150, windKmh, 0, windKmh, 0.5, 100, wind,
            RainChancePct: rain, WeatherCode: code);

    private static List<(string, string, ForecastHourDto)> Day(Func<int, ForecastHourDto> make) =>
        Enumerable.Range(0, 24).Select(h => ("maresias", "Maresias", make(h))).ToList();

    private static readonly IdealSeaDto Ideal = new(0.8, 1.5, 0, 0, 0, null, 0);

    [Fact]
    public void Passou_de_1_metro_avisa_a_maior_onda_de_dia()
    {
        var pick = SeaAlertRules.OverOneMeter(Day(h => Hour(h, h == 10 ? 1.4 : h == 2 ? 2.0 : 0.9)));
        Assert.NotNull(pick);
        Assert.Equal(1.4, pick.WaveHeightM); // a de 2 m é de madrugada: não conta
        Assert.Equal(Local(10), pick.TimeUtc);
    }

    [Fact]
    public void Um_metro_certinho_nao_passou_de_1_metro()
    {
        Assert.Null(SeaAlertRules.OverOneMeter(Day(h => Hour(h, 1.04))));
    }

    [Fact]
    public void Uaradei_precisa_de_muito_sol_e_ondas_boas()
    {
        var pick = SeaAlertRules.Uaradei(Ideal, Day(h => Hour(h, 1.1)));
        Assert.NotNull(pick);
        Assert.Equal("maresias", pick.SpotSlug);
    }

    [Fact]
    public void Sem_sol_nao_e_Uaradei()
    {
        Assert.Null(SeaAlertRules.Uaradei(Ideal, Day(h => Hour(h, 1.1, rain: h == 13 ? 40 : 5))));
        Assert.Null(SeaAlertRules.Uaradei(Ideal, Day(h => Hour(h, 1.1, code: 3))));
    }

    [Fact]
    public void Com_vento_maral_forte_nao_e_Uaradei()
    {
        Assert.Null(SeaAlertRules.Uaradei(Ideal, Day(h => Hour(h, 1.1, WindKind.Maral, windKmh: 20))));
    }

    [Fact]
    public void Mar_pequeno_nao_e_Uaradei()
    {
        Assert.Null(SeaAlertRules.Uaradei(Ideal, Day(h => Hour(h, 0.3))));
    }

    [Theory]
    [InlineData(5, 4)]   // 5h UTC → 9h UTC (6h de Brasília)
    [InlineData(12, 9)]  // 12h UTC → 21h UTC (18h de Brasília)
    [InlineData(22, 11)] // 22h UTC → 9h UTC do dia seguinte
    public void Alerta_roda_as_6h_e_as_18h_de_Brasilia(int nowUtcHour, int hoursUntil)
    {
        var now = new DateTime(2026, 12, 24, nowUtcHour, 0, 0, DateTimeKind.Utc);
        Assert.Equal(TimeSpan.FromHours(hoursUntil), SeaAlertWorker.UntilNextRun(now));
    }
}
