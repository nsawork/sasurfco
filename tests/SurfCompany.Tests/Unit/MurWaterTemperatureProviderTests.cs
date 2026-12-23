using SurfCompany.Infrastructure.Forecasts;

namespace SurfCompany.Tests.Unit;

public sealed class MurWaterTemperatureProviderTests
{
    // Formato do ERDDAP: nomes, unidades e depois "tempo,lat,lon,temperatura" (NaN = terra/sem medida).
    private const string Csv = """
        time,latitude,longitude,analysed_sst
        UTC,degrees_north,degrees_east,degree_C
        2026-12-21T09:00:00Z,-23.79,-45.6,NaN
        2026-12-21T09:00:00Z,-23.82,-45.6,25.1
        2026-12-21T09:00:00Z,-23.94,-45.6,24.2
        """;

    [Fact]
    public void Escolhe_o_ponto_de_mar_medido_mais_perto_e_ignora_terra()
    {
        var reading = MurWaterTemperatureProvider.Nearest(Csv, -23.79, -45.6);

        Assert.NotNull(reading);
        Assert.Equal(25.1, reading.TempC);
        Assert.Equal(new DateTime(2026, 12, 21, 9, 0, 0, DateTimeKind.Utc), reading.MeasuredAtUtc);
    }

    [Fact]
    public void So_terra_por_perto_nao_tem_medida()
    {
        const string landOnly = "time,latitude,longitude,analysed_sst\nUTC,degrees_north,degrees_east,degree_C\n2026-12-21T09:00:00Z,-23.79,-45.6,NaN\n";
        Assert.Null(MurWaterTemperatureProvider.Nearest(landOnly, -23.79, -45.6));
    }
}
