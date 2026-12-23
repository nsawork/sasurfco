using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Tests.Unit;

public sealed class WetsuitTests
{
    [Theory]
    [InlineData(26.0, "Bermuda ou lycra")]
    [InlineData(24.0, "Bermuda ou lycra")]
    [InlineData(23.9, "Lycra ou 2 mm")]
    [InlineData(21.0, "Lycra ou 2 mm")]
    [InlineData(20.5, "3/2 mm")]
    [InlineData(18.0, "3/2 mm")]
    [InlineData(17.0, "4/3 mm")]
    [InlineData(15.0, "4/3 mm")]
    [InlineData(14.9, "5/4 mm pra cima")]
    [InlineData(10.0, "5/4 mm pra cima")]
    public void Roupa_segue_as_faixas_de_temperatura_da_agua(double water, string expected)
    {
        Assert.Equal(expected, Wetsuit.Suggest(water));
    }

    [Fact]
    public void Sem_temperatura_da_agua_nao_sugere_roupa()
    {
        Assert.Null(Wetsuit.Suggest(null));
    }
}
