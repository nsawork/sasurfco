using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Tests.Unit;

public sealed class WaveEnergyTests
{
    [Theory]
    [InlineData(0.7, 308)] // Maresias num dia comum
    [InlineData(1.0, 628)]
    [InlineData(2.0, 2514)]
    public void Calcula_joules_por_metro_quadrado(double heightM, double expected)
    {
        Assert.Equal(expected, WaveEnergy.JoulesPerSquareMeter(heightM));
    }

    [Fact]
    public void Onda_duas_vezes_mais_alta_tem_quatro_vezes_mais_energia()
    {
        var small = WaveEnergy.JoulesPerSquareMeter(0.5)!.Value;
        var big = WaveEnergy.JoulesPerSquareMeter(1.0)!.Value;

        Assert.InRange(big / small, 3.9, 4.1);
    }

    [Fact]
    public void Sem_altura_nao_tem_energia()
    {
        Assert.Null(WaveEnergy.JoulesPerSquareMeter(null));
    }
}
