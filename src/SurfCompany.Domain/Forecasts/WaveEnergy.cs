namespace SurfCompany.Domain.Forecasts;

/// <summary>
/// Energia das ondas por metro quadrado de mar: E = ρ · g · Hs² / 16 (fórmula padrão da oceanografia).
/// Depende do QUADRADO da altura: onda 2x mais alta = 4x mais energia.
/// </summary>
public static class WaveEnergy
{
    /// <summary>Densidade da água do mar (kg/m³).</summary>
    public const double SeawaterDensity = 1025;

    /// <summary>Gravidade (m/s²).</summary>
    public const double Gravity = 9.81;

    /// <summary>Energia em joules por m² a partir da altura significativa (m). Sem altura, sem energia.</summary>
    public static double? JoulesPerSquareMeter(double? significantHeightM) =>
        significantHeightM is { } h ? Math.Round(SeawaterDensity * Gravity * h * h / 16) : null;
}
