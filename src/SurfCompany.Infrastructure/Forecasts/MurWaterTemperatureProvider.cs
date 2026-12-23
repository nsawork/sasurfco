using System.Globalization;
using Microsoft.Extensions.Options;
using SurfCompany.Application.Forecasts;

namespace SurfCompany.Infrastructure.Forecasts;

public sealed class WaterTemperatureOptions
{
    public const string SectionName = "WaterTemperature";

    /// <summary>Servidor ERDDAP público da NOAA CoastWatch (sem chave).</summary>
    public string BaseUrl { get; set; } = "https://coastwatch.pfeg.noaa.gov/erddap/";

    /// <summary>Liga o relógio que atualiza duas vezes ao dia (desligado nos testes).</summary>
    public bool Enabled { get; set; } = true;
}

/// <summary>
/// Temperatura da água por satélite: NASA JPL MUR SST (análise diária, grade de ~1 km), servida pela NOAA CoastWatch.
/// Colado na areia o satélite não mede (vem vazio), então pega um quadrado ao redor do pico e escolhe o ponto de mar
/// medido mais perto do próprio pico (cada praia tem a sua). Primeiro ponto a ponto (~1 km) num quadrado de ~7 km;
/// se ali for tudo terra, um quadrado de ~15 km (de 3 em 3 km) e, por último, um de ~40 km.
/// </summary>
public sealed class MurWaterTemperatureProvider(HttpClient http) : IWaterTemperatureProvider
{
    public string SourceName => "NASA JPL MUR SST (satélite), via NOAA CoastWatch";

    public async Task<WaterTemperatureReading?> GetLatestAsync(double latitude, double longitude, CancellationToken cancellationToken) =>
        await NearestAsync(latitude, longitude, 0.06, 1, cancellationToken)
        ?? await NearestAsync(latitude, longitude, 0.15, 3, cancellationToken)
        ?? await NearestAsync(latitude, longitude, 0.4, 8, cancellationToken);

    private async Task<WaterTemperatureReading?> NearestAsync(double lat, double lon, double half, int stride, CancellationToken cancellationToken)
    {
        string N(double v) => v.ToString("0.####", CultureInfo.InvariantCulture);
        // analysed_sst[(último dia)][(lat mín):passo:(lat máx)][(lon mín):passo:(lon máx)], colchetes codificados para a URL.
        var query = $"analysed_sst%5B(last)%5D%5B({N(lat - half)}):{stride}:({N(lat + half)})%5D%5B({N(lon - half)}):{stride}:({N(lon + half)})%5D";
        var csv = await http.GetStringAsync($"griddap/jplMURSST41.csv?{query}", cancellationToken);
        return Nearest(csv, lat, lon);
    }

    /// <summary>
    /// Lê o CSV do ERDDAP (2 linhas de cabeçalho; depois "tempo,lat,lon,temperatura") e devolve o ponto com medida
    /// mais perto de (lat, lon). Separado da busca para dar para testar sem internet.
    /// </summary>
    public static WaterTemperatureReading? Nearest(string csv, double lat, double lon)
    {
        var cosLat = Math.Cos(lat * Math.PI / 180);
        WaterTemperatureReading? best = null;
        var bestDistance = double.MaxValue;

        foreach (var line in csv.Split('\n', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Skip(2))
        {
            var cols = line.Split(',');
            if (cols.Length < 4 || !double.TryParse(cols[3], NumberStyles.Float, CultureInfo.InvariantCulture, out var temp) || double.IsNaN(temp))
                continue;
            if (!DateTime.TryParse(cols[0], CultureInfo.InvariantCulture, DateTimeStyles.AdjustToUniversal | DateTimeStyles.AssumeUniversal, out var time))
                continue;
            var dLat = double.Parse(cols[1], CultureInfo.InvariantCulture) - lat;
            var dLon = (double.Parse(cols[2], CultureInfo.InvariantCulture) - lon) * cosLat;
            var distance = dLat * dLat + dLon * dLon;
            if (distance < bestDistance)
            {
                bestDistance = distance;
                best = new WaterTemperatureReading(DateTime.SpecifyKind(time, DateTimeKind.Utc), temp);
            }
        }
        return best;
    }
}
