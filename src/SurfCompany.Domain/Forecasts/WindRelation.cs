namespace SurfCompany.Domain.Forecasts;

/// <summary>Como o vento sopra em relação à praia (gíria do surf).</summary>
public enum WindKind
{
    /// <summary>Vem da terra e sopra para o mar, contra a onda: segura a onda e deixa ela lisa (o melhor).</summary>
    Terral,

    /// <summary>Sopra de lado, ao longo da praia.</summary>
    Lateral,

    /// <summary>Vem do mar, no mesmo sentido das ondas: bagunça a onda.</summary>
    Maral
}

public static class WindRelation
{
    /// <summary>
    /// Compara de onde vem o vento com para onde a praia olha.
    /// Vento vindo do lado do mar (até 45° da frente da praia) = maral; vindo de trás (até 45° das costas) = terral;
    /// o resto = lateral. Sem um dos dois números, não dá para dizer.
    /// </summary>
    public static WindKind? Classify(double? windFromDeg, double? beachFacingDeg)
    {
        if (windFromDeg is not { } wind || beachFacingDeg is not { } facing) return null;

        var diff = Math.Abs(((wind - facing) % 360 + 540) % 360 - 180); // 0..180
        return diff switch
        {
            <= 45 => WindKind.Maral,
            >= 135 => WindKind.Terral,
            _ => WindKind.Lateral
        };
    }
}
