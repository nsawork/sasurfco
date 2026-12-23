namespace SurfCompany.Domain.Forecasts;

/// <summary>
/// Roupa sugerida pela temperatura da água, na referência comum de lojas e escolas de surf
/// (cada pessoa sente frio de um jeito, por isso o app mostra como sugestão). Faixas combinadas com o Nicolas.
/// </summary>
public static class Wetsuit
{
    public static string? Suggest(double? waterTempC) => waterTempC switch
    {
        null => null,
        >= 24 => "Bermuda ou lycra",
        >= 21 => "Lycra ou 2 mm",
        >= 18 => "3/2 mm",
        >= 15 => "4/3 mm",
        _ => "5/4 mm pra cima",
    };
}
