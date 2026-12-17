using SurfCompany.Application.Forecasts;

namespace SurfCompany.Tests.Unit;

public sealed class TideAnalyzerTests
{
    private static readonly DateTime Start = new(2026, 12, 16, 0, 0, 0, DateTimeKind.Utc);

    /// <summary>Maré "de livro": duas cheias e duas secas por dia (período de 12,42 h), amplitude 0,5 m.</summary>
    private static double Tide(int hour) => 0.5 * Math.Cos(2 * Math.PI * hour / 12.42);

    private static List<DateTime> Hours(int count) => Enumerable.Range(0, count).Select(h => Start.AddHours(h)).ToList();

    [Fact]
    public void Maré_limpa_tem_duas_cheias_e_duas_secas_por_dia()
    {
        var levels = Enumerable.Range(0, 48).Select(h => (double?)Tide(h)).ToList();

        var extremes = TideAnalyzer.FindExtremes(Hours(48), TideAnalyzer.Smooth(levels));

        // Em 48 h: secas ~6,2 h, 18,6 h, 31,1 h, 43,5 h e cheias ~12,4 h, 24,8 h, 37,3 h.
        Assert.Equal(4, extremes.Count(e => !e.IsHigh));
        Assert.Equal(3, extremes.Count(e => e.IsHigh));
        var firstHigh = extremes.First(e => e.IsHigh);
        Assert.InRange(firstHigh.TimeUtc, Start.AddHours(12), Start.AddHours(12.9)); // a parábola acha o minuto
    }

    [Fact]
    public void Tremidos_pequenos_do_modelo_sao_ignorados()
    {
        // Mesma maré, mas com um "zigue-zague" de 6 cm a cada 2 h (como o modelo faz perto da costa).
        var levels = Enumerable.Range(0, 48).Select(h => (double?)(Tide(h) + (h % 4 < 2 ? 0.06 : -0.06))).ToList();

        var extremes = TideAnalyzer.FindExtremes(Hours(48), TideAnalyzer.Smooth(levels));

        Assert.Equal(7, extremes.Count);
        // Sempre alternando cheia, seca, cheia...
        Assert.All(extremes.Zip(extremes.Skip(1)), pair => Assert.NotEqual(pair.First.IsHigh, pair.Second.IsHigh));
        // E nenhuma dupla vizinha mais perto que 3 h.
        Assert.All(extremes.Zip(extremes.Skip(1)), pair => Assert.True(pair.Second.TimeUtc - pair.First.TimeUtc >= TideAnalyzer.MinGap));
    }

    [Fact]
    public void Sem_dados_de_mare_nao_inventa_nada()
    {
        var levels = Enumerable.Repeat<double?>(null, 24).ToList();

        var smoothed = TideAnalyzer.Smooth(levels);
        var extremes = TideAnalyzer.FindExtremes(Hours(24), smoothed);

        Assert.All(smoothed, Assert.Null);
        Assert.Empty(extremes);
    }

    [Fact]
    public void Suavizar_faz_a_media_de_3_horas_e_respeita_buracos()
    {
        var smoothed = TideAnalyzer.Smooth([0.0, 0.3, 0.6, null, 0.9]);

        Assert.Equal(0.15, smoothed[0]!.Value, 3); // só tem vizinho de um lado
        Assert.Equal(0.3, smoothed[1]!.Value, 3);
        Assert.Equal(0.45, smoothed[2]!.Value, 3); // o buraco não entra na conta
        Assert.Null(smoothed[3]);
        Assert.Equal(0.9, smoothed[4]!.Value, 3);
    }
}
