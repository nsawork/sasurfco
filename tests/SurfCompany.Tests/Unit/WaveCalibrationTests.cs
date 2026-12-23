using SurfCompany.Application.Forecasts;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Tests.Unit;

public sealed class WaveCalibrationTests
{
    private static WaveCalibrationSample Sample(double model, double reference, int hoursAgo = 0) =>
        new(Guid.Empty, DateTime.UtcNow.AddHours(-hoursAgo), model, reference, DateTime.UtcNow);

    [Fact]
    public void Fator_e_a_media_das_proporcoes_referencia_sobre_modelo()
    {
        // São Pedro: Surfguru 0,4 com modelo 0,58 (69%) e 0,3 com modelo 0,48 (63%) → 66%.
        Assert.Equal(0.66, WaveCalibrationService.FactorFrom([Sample(0.58, 0.4), Sample(0.48, 0.3, 1)]));
    }

    [Fact]
    public void Sem_comparacao_usa_o_padrao_de_70_por_cento()
    {
        Assert.Equal(WaveCalibrationService.DefaultFactor, WaveCalibrationService.FactorFrom([]));
    }

    [Fact]
    public void So_as_10_comparacoes_mais_recentes_contam()
    {
        var old = Enumerable.Range(20, 5).Select(h => Sample(1.0, 0.2, h));     // antigas: 20%
        var recent = Enumerable.Range(0, 10).Select(h => Sample(1.0, 0.8, h));  // recentes: 80%
        Assert.Equal(0.8, WaveCalibrationService.FactorFrom(old.Concat(recent)));
    }

    [Fact]
    public void Modelo_sem_altura_nao_pode_virar_comparacao()
    {
        Assert.Throws<SurfCompany.Domain.Common.DomainException>(() => Sample(0, 0.3));
    }
}
