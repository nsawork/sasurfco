using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Forecasts;

/// <summary>
/// Temperatura da água medida por satélite (NASA MUR, um valor por dia) no ponto de mar mais perto do pico.
/// Uma linha por pico, atualizada a cada busca. É mais fiel perto da costa do que o modelo da previsão.
/// </summary>
public class SpotWaterTemperature : Entity
{
    public Guid SpotId { get; private set; }
    public double TempC { get; private set; }
    /// <summary>Dia a que a medida se refere (o satélite chega com 1 a 2 dias de atraso).</summary>
    public DateTime MeasuredAtUtc { get; private set; }
    public DateTime FetchedAtUtc { get; private set; }

    private SpotWaterTemperature() { }

    public SpotWaterTemperature(Guid spotId) => SpotId = spotId;

    public void Update(double tempC, DateTime measuredAtUtc, DateTime fetchedAtUtc)
    {
        TempC = tempC;
        MeasuredAtUtc = DateTime.SpecifyKind(measuredAtUtc, DateTimeKind.Utc);
        FetchedAtUtc = DateTime.SpecifyKind(fetchedAtUtc, DateTimeKind.Utc);
    }
}
