using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Forecasts;

/// <summary>
/// Uma comparação enviada pelo Nicolas: numa hora, o modelo dizia X metros e a referência (ex.: o Surfguru, ou o
/// mar de verdade) dizia Y. A média das proporções Y/X vira o "fator da praia": quanto da onda de fora chega nela.
/// </summary>
public class WaveCalibrationSample : Entity
{
    public Guid SpotId { get; private set; }
    public DateTime TimeUtc { get; private set; }
    /// <summary>Altura do modelo naquela hora, sem fator.</summary>
    public double ModelHeightM { get; private set; }
    /// <summary>Altura de referência (ex.: a do Surfguru na mesma hora).</summary>
    public double ReferenceHeightM { get; private set; }

    public double Ratio => ReferenceHeightM / ModelHeightM;

    private WaveCalibrationSample() { }

    public WaveCalibrationSample(Guid spotId, DateTime timeUtc, double modelHeightM, double referenceHeightM, DateTime createdAtUtc)
    {
        if (modelHeightM <= 0) throw new DomainException("Sem altura do modelo nesta hora para comparar.");
        if (referenceHeightM is < 0 or > 15) throw new DomainException("A altura de referência deve estar entre 0 e 15 m.");
        SpotId = spotId;
        TimeUtc = DateTime.SpecifyKind(timeUtc, DateTimeKind.Utc);
        ModelHeightM = modelHeightM;
        ReferenceHeightM = referenceHeightM;
        CreatedAtUtc = DateTime.SpecifyKind(createdAtUtc, DateTimeKind.Utc);
    }
}
