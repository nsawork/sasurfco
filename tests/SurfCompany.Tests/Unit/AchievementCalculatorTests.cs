using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Tests.Unit;

public sealed class AchievementCalculatorTests
{
    private static readonly DateTime Start = new(2026, 11, 2, 10, 0, 0, DateTimeKind.Utc); // segunda-feira

    private static SessionConditions Sea(double height) => new(height, 9, 150, height, 10, 150, 10, 300, null, 0.5, 100);

    private static SummarySession S(int day, string spot = "maresias", int minutes = 60, double? height = null) =>
        new(Guid.NewGuid(), spot, spot == "maresias" ? "Maresias" : spot, Start.AddDays(day), minutes, height is { } h ? Sea(h) : null, []);

    private static AchievementDto Get(IReadOnlyList<AchievementDto> all, string id) => all.Single(a => a.Id == id);

    [Fact]
    public void Sessoes_contam_na_ordem_e_a_que_completa_a_marca_ganha_a_conquista()
    {
        var sessions = Enumerable.Range(0, 6).Select(i => S(i)).ToList();
        var all = AchievementCalculator.Compute(sessions);

        Assert.Equal(sessions[0].Id, Get(all, "sessoes-1").SessionId);
        Assert.Equal(sessions[4].Id, Get(all, "sessoes-5").SessionId);
        var ten = Get(all, "sessoes-10");
        Assert.False(ten.Unlocked);
        Assert.Equal(6, ten.Progress);
        Assert.Equal(10, ten.Target);
    }

    [Fact]
    public void Horas_somam_as_duracoes()
    {
        var all = AchievementCalculator.Compute([S(0, minutes: 300), S(1, minutes: 240), S(2, minutes: 120)]);
        Assert.True(Get(all, "horas-10").Unlocked); // 5 + 4 + 2 = 11 h
        Assert.Equal(11, Get(all, "horas-30").Progress);
    }

    [Fact]
    public void Picos_dao_a_primeira_vez_em_cada_um_e_contam_os_diferentes()
    {
        var all = AchievementCalculator.Compute([S(0), S(1), S(2, "tombo"), S(3, "bonete")]);
        Assert.True(Get(all, "pico-maresias").Unlocked);
        Assert.True(Get(all, "pico-tombo").Unlocked);
        Assert.True(Get(all, "picos-3").Unlocked);
        Assert.Equal(3, Get(all, "picos-5").Progress);
    }

    [Fact]
    public void Ondas_usam_o_mar_daquela_hora_arredondado()
    {
        var all = AchievementCalculator.Compute([S(0, height: 0.7), S(1, height: 0.96), S(2, height: 1.3)]);
        Assert.True(Get(all, "onda-1.0").Unlocked); // 0,96 aparece como 1,0 m
        Assert.False(Get(all, "onda-1.5").Unlocked);
        Assert.Equal(1.3, Get(all, "onda-1.5").Progress);
    }

    [Fact]
    public void Constancia_precisa_de_4_semanas_seguidas()
    {
        var gap = AchievementCalculator.Compute([S(0), S(7), S(21), S(28)]); // pulou a 3ª semana
        Assert.False(Get(gap, "constancia-4").Unlocked);
        Assert.Equal(2, Get(gap, "constancia-4").Progress);

        var row = AchievementCalculator.Compute([S(0), S(8), S(15), S(16), S(23)]);
        Assert.True(Get(row, "constancia-4").Unlocked);
    }

    [Theory]
    [InlineData("sessoes-1", null, "1ª sessão")]
    [InlineData("sessoes-20", null, "20 sessões")]
    [InlineData("horas-30", null, "30 horas na água")]
    [InlineData("pico-sao-pedro", "São Pedro", "1ª vez em São Pedro")]
    [InlineData("onda-1.5", null, "1ª onda de 1,5 m")]
    [InlineData("onda-1.0", null, "1ª onda de 1 m")]
    public void Nome_da_conquista_pelo_id(string id, string? spot, string title)
    {
        Assert.Equal(title, AchievementCalculator.TitleOf(id, spot));
    }
}
