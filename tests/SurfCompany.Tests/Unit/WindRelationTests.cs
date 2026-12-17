using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Tests.Unit;

public sealed class WindRelationTests
{
    // Maresias olha para o sul (180°): o mar fica ao sul e a terra ao norte.
    private const double Maresias = 180;

    [Theory]
    [InlineData(0)]   // vento do norte: vem da serra, sopra para o mar
    [InlineData(20)]  // NNE ainda é terral
    [InlineData(340)] // NNO também
    public void Vento_que_vem_da_terra_e_terral(double windFrom)
    {
        Assert.Equal(WindKind.Terral, WindRelation.Classify(windFrom, Maresias));
    }

    [Theory]
    [InlineData(180)] // vento do sul: vem do mar, junto com as ondas
    [InlineData(150)] // SSE
    [InlineData(215)] // SO
    public void Vento_que_vem_do_mar_e_maral(double windFrom)
    {
        Assert.Equal(WindKind.Maral, WindRelation.Classify(windFrom, Maresias));
    }

    [Theory]
    [InlineData(90)]  // leste: de lado
    [InlineData(270)] // oeste: do outro lado
    public void Vento_de_lado_e_cruzado(double windFrom)
    {
        Assert.Equal(WindKind.Cruzado, WindRelation.Classify(windFrom, Maresias));
    }

    [Fact]
    public void Funciona_passando_pelo_norte_0_360()
    {
        // Praia olhando para 10°: vento de 350° vem do mar (20° de diferença, não 340°).
        Assert.Equal(WindKind.Maral, WindRelation.Classify(350, 10));
    }

    [Fact]
    public void Sem_direcao_nao_classifica()
    {
        Assert.Null(WindRelation.Classify(null, Maresias));
        Assert.Null(WindRelation.Classify(90, null));
    }
}
