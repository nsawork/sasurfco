using SurfCompany.Domain.Common;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Tests.Unit;

public sealed class SurfSpotTests
{
    [Fact]
    public void Cria_pico_normalizando_slug_e_textos()
    {
        var spot = new SurfSpot("  Praia do Norte ", "Praia-Do-Norte", "Nazaré", "Portugal", 39.62, -9.08, "  ");

        Assert.Equal("Praia do Norte", spot.Name);
        Assert.Equal("praia-do-norte", spot.Slug);
        Assert.Null(spot.Description);
    }

    [Theory]
    [InlineData(91, 0)]
    [InlineData(-91, 0)]
    [InlineData(0, 181)]
    [InlineData(0, -181)]
    public void Rejeita_coordenadas_invalidas(double latitude, double longitude)
    {
        Assert.Throws<DomainException>(() =>
            new SurfSpot("Pico", "pico", "Região", "País", latitude, longitude));
    }

    [Fact]
    public void Rejeita_nome_vazio()
    {
        Assert.Throws<DomainException>(() =>
            new SurfSpot(" ", "pico", "Região", "País", 0, 0));
    }
}
