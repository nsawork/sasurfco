using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Forecasts;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Tests.Unit;

public sealed class SurfSummaryCalculatorTests
{
    private static SessionConditions Sea(double height, WindKind wind, double period = 10, double energy = 500) =>
        new(height, period, 150, null, null, null, 12, 0, wind, null, energy);

    private static SummarySession Session(string spot, DateTime startedUtc, int? minutes = 60, SessionConditions? sea = null, params decimal[] scores) =>
        new(Guid.NewGuid(), spot, spot.ToUpperInvariant(), startedUtc, minutes, sea, scores);

    private static readonly DateTime Jan = new(2026, 1, 10, 12, 0, 0, DateTimeKind.Utc);

    [Fact]
    public void Soma_sessoes_horas_praias_e_media_das_notas()
    {
        var summary = SurfSummaryCalculator.Build(
        [
            Session("maresias", Jan, 90, null, 8m, 6m),
            Session("maresias", Jan.AddDays(1), 30, null, 7m),
            Session("tombo", Jan.AddDays(2), null),
        ], 2026, [2026]);

        Assert.Equal(3, summary.Sessions);
        Assert.Equal(2.0, summary.Hours); // a sessão sem duração não entra nas horas
        Assert.Equal(2, summary.Spots);
        Assert.Equal(7.00m, summary.ScoreAverage);
        Assert.Equal(3, summary.ScoreCount);
        Assert.Equal("maresias", summary.TopSpots[0].Slug);
        Assert.Equal(2, summary.TopSpots[0].Sessions);
    }

    [Fact]
    public void Dia_e_mes_seguem_o_horario_de_brasilia()
    {
        // 01:00 UTC de 1º de fevereiro = 22:00 de 31 de janeiro em Brasília.
        var late = new DateTime(2026, 2, 1, 1, 0, 0, DateTimeKind.Utc);
        var summary = SurfSummaryCalculator.Build([Session("maresias", late)], 2026, [2026]);

        Assert.Equal(new DateOnly(2026, 1, 31), Assert.Single(summary.Days).Date);
        Assert.Equal(12, summary.Months.Count);
        Assert.Equal(1, summary.Months[0].Sessions);
        Assert.Equal(0, summary.Months[1].Sessions);
    }

    [Fact]
    public void Mar_ideal_pega_a_faixa_mais_comum_e_o_percentual_do_vento()
    {
        var ideal = SurfSummaryCalculator.IdealSea(
        [
            Session("a", Jan, sea: Sea(1.1, WindKind.Terral, period: 9)),
            Session("a", Jan, sea: Sea(1.3, WindKind.Terral, period: 11)),
            Session("a", Jan, sea: Sea(2.2, WindKind.Maral, period: 13)),
            Session("a", Jan, sea: Sea(1.4, WindKind.Cruzado, period: 11)),
        ]);

        Assert.NotNull(ideal);
        Assert.Equal(1.0, ideal.HeightFromM);
        Assert.Equal(1.5, ideal.HeightToM);
        Assert.Equal(50, ideal.TerralPercent);
        Assert.Equal(25, ideal.CruzadoPercent);
        Assert.Equal(25, ideal.MaralPercent);
        Assert.Equal(11.0, ideal.PeriodS);
    }

    [Fact]
    public void Mar_ideal_precisa_de_tres_sessoes_com_previsao()
    {
        Assert.Null(SurfSummaryCalculator.IdealSea([Session("a", Jan, sea: Sea(1, WindKind.Terral)), Session("a", Jan)]));
    }

    [Fact]
    public void Recordes_apontam_a_sessao_certa()
    {
        var big = Session("a", Jan, 40, Sea(2.4, WindKind.Maral, energy: 3000));
        var longOne = Session("b", Jan.AddDays(1), 200, Sea(1, WindKind.Terral));
        var bestScore = Session("c", Jan.AddDays(2), 60, null, 9.5m, 9m);

        var records = SurfSummaryCalculator.Records([big, longOne, bestScore]);

        Assert.Equal(big.Id, records.BiggestWave!.SessionId);
        Assert.Equal(2.4, records.BiggestWave.Value);
        Assert.Equal(longOne.Id, records.LongestSession!.SessionId);
        Assert.Equal(big.Id, records.MostEnergy!.SessionId);
        Assert.Equal(bestScore.Id, records.BestScore!.SessionId);
        Assert.Equal(9.25, records.BestScore.Value);
    }

    [Fact]
    public void Em_tudo_os_meses_vao_ate_o_ultimo_com_pelo_menos_12()
    {
        // Poucos meses: completa para trás até 12 (com 1 mês só o gráfico virava um ponto invisível).
        var months = SurfSummaryCalculator.Months([Session("a", new DateTime(2025, 11, 5, 12, 0, 0)), Session("a", new DateTime(2026, 2, 5, 12, 0, 0))], null);
        Assert.Equal(12, months.Count);
        Assert.Equal((2025, 3), (months[0].Year, months[0].Month));
        Assert.Equal((2026, 2), (months[^1].Year, months[^1].Month));
        Assert.Equal(1, months.Single(m => m is { Year: 2025, Month: 11 }).Sessions);

        // Muitos meses: do primeiro ao último.
        var long_ = SurfSummaryCalculator.Months([Session("a", new DateTime(2024, 1, 5, 12, 0, 0)), Session("a", new DateTime(2026, 2, 5, 12, 0, 0))], null);
        Assert.Equal(26, long_.Count);
        Assert.Equal((2024, 1), (long_[0].Year, long_[0].Month));
    }

    [Fact]
    public void Proximo_bom_dia_prefere_altura_ideal_com_terral_e_de_dia()
    {
        var ideal = new IdealSeaDto(1.0, 1.5, 60, 20, 20, 10, 5);
        ForecastHourDto Hour(int utcHour, double height, WindKind wind, double windKmh = 15) =>
            new(new DateTime(2026, 12, 20, utcHour, 0, 0, DateTimeKind.Utc), height, 10, 150, null, null, null, windKmh, 0, null, null, null, wind);

        var pick = SurfSummaryCalculator.PickNextGoodDay(ideal,
        [
            ("a", "A", Hour(4, 1.25, WindKind.Terral)),   // 01h em Brasília: de madrugada, não conta
            ("a", "A", Hour(12, 1.25, WindKind.Maral)),   // altura perfeita, mas maral
            ("b", "B", Hour(13, 1.3, WindKind.Terral)),   // quase perfeita e terral: a melhor
            ("b", "B", Hour(14, 3.0, WindKind.Terral)),   // grande demais
        ]);

        Assert.NotNull(pick);
        Assert.Equal("b", pick.SpotSlug);
        Assert.Equal(13, pick.TimeUtc.Hour);
    }

    [Fact]
    public void Sem_hora_parecida_nao_ha_proximo_bom_dia()
    {
        var ideal = new IdealSeaDto(1.0, 1.5, 60, 20, 20, 10, 5);
        var flat = new ForecastHourDto(new DateTime(2026, 12, 20, 13, 0, 0, DateTimeKind.Utc), 0.2, 6, 150, null, null, null, 5, 0, null, null, null, WindKind.Terral);
        Assert.Null(SurfSummaryCalculator.PickNextGoodDay(ideal, [("a", "A", flat)]));
    }
}
