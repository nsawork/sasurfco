using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Tests.Unit;

public sealed class SpotForecastHourTests
{
    [Fact]
    public void Busca_sem_vento_e_clima_atualiza_as_ondas_e_mantem_o_vento_e_o_clima_guardados()
    {
        var hour = new SpotForecastHour(Guid.NewGuid(), DateTime.UtcNow);
        hour.Update(new ForecastValues(0.8, 8, 150, 0.6, 9, 155, WindSpeedKmh: 12, WindDirectionDeg: 340, WindGustKmh: 18,
            SeaLevelM: 0.3, AirTempC: 26, WeatherCode: 2), "antes", DateTime.UtcNow);

        // A Open-Meteo barrou vento e clima (429): só ondas na busca nova.
        hour.Update(new ForecastValues(0.5, 7, 140, 0.4, 8, 150, null, null, null), "depois", DateTime.UtcNow);

        Assert.Equal(0.5, hour.WaveHeightM);
        Assert.Equal(12, hour.WindSpeedKmh);
        Assert.Equal(340, hour.WindDirectionDeg);
        Assert.Equal(0.3, hour.SeaLevelM);
        Assert.Equal(26, hour.AirTempC);
    }
}
