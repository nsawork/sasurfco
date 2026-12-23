using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Application.Forecasts;

public interface IWaveCalibrationService
{
    /// <summary>Fator de cada pico (picos sem comparação usam o padrão).</summary>
    Task<IReadOnlyDictionary<Guid, double>> GetFactorsAsync(CancellationToken cancellationToken);
    Task<double> GetFactorAsync(Guid spotId, CancellationToken cancellationToken);
}

/// <summary>
/// Fator por praia: o modelo de ondas dá a onda um pouco antes da praia, e cada praia recebe uma parte dela
/// (aberta recebe quase tudo; protegida, bem menos). O fator é a média das últimas comparações com o Surfguru,
/// que o Nicolas manda e entram por migração (tabela WaveCalibrationSamples). Vale só para a altura (onda e swell)
/// e, com ela, a energia; período, direção e vento não mudam.
/// </summary>
public sealed class WaveCalibrationService(IAppDbContext db) : IWaveCalibrationService
{
    /// <summary>
    /// Praia ainda não comparada: mostra o modelo como ele é (100%). Um chute igual para todas não serve: no Guarujá o
    /// modelo exagera (São Pedro 66%, Tombo 56%), mas em Itamambuca ele fica abaixo (148%).
    /// </summary>
    public const double DefaultFactor = 1.0;
    public const double MinFactor = 0.2;
    public const double MaxFactor = 1.5;
    /// <summary>Só as comparações mais recentes contam (o mar e o modelo mudam com o tempo).</summary>
    public const int SamplesUsed = 10;

    public static double FactorFrom(IEnumerable<WaveCalibrationSample> samples)
    {
        var ratios = samples.OrderByDescending(s => s.TimeUtc).Take(SamplesUsed).Select(s => s.Ratio).ToList();
        return ratios.Count == 0 ? DefaultFactor : Math.Round(Math.Clamp(ratios.Average(), MinFactor, MaxFactor), 2);
    }

    /// <summary>
    /// Praias que usam o fator de uma vizinha parecida enquanto não têm comparação própria (pedido do Nicolas): cada uma
    /// continua com a sua altura do modelo, só o fator é o da vizinha. Com comparação própria, vale a própria.
    /// </summary>
    public static readonly IReadOnlyDictionary<string, string> BorrowsFactorFrom = new Dictionary<string, string>
    {
        ["iporanga"] = "sao-pedro",
        ["praia-branca"] = "sao-pedro",
        ["asturias"] = "tombo",
    };

    public async Task<IReadOnlyDictionary<Guid, double>> GetFactorsAsync(CancellationToken cancellationToken)
    {
        var samples = (await db.WaveCalibrationSamples.AsNoTracking().ToListAsync(cancellationToken)).ToLookup(s => s.SpotId);
        var spots = await db.SurfSpots.AsNoTracking().Select(s => new { s.Id, s.Slug }).ToListAsync(cancellationToken);
        var idBySlug = spots.ToDictionary(s => s.Slug, s => s.Id);

        double FactorOf(Guid id, string slug)
        {
            if (samples[id].Any()) return FactorFrom(samples[id]);
            if (BorrowsFactorFrom.TryGetValue(slug, out var neighbor) && idBySlug.TryGetValue(neighbor, out var neighborId))
                return FactorFrom(samples[neighborId]);
            return DefaultFactor;
        }

        return spots.ToDictionary(s => s.Id, s => FactorOf(s.Id, s.Slug));
    }

    public async Task<double> GetFactorAsync(Guid spotId, CancellationToken cancellationToken) =>
        (await GetFactorsAsync(cancellationToken)).GetValueOrDefault(spotId, DefaultFactor);
}
