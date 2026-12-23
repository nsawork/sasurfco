using System.Globalization;
using System.Net;
using System.Text;
using Microsoft.Extensions.Options;
using SurfCompany.Infrastructure.Forecasts;

namespace SurfCompany.Tests.Unit;

/// <summary>Testa o provedor real com respostas simuladas da Open-Meteo (sem internet).</summary>
public sealed class OpenMeteoForecastProviderTests
{
    private const string MarineJson = """
        { "hourly": {
            "time": ["2026-12-16T00:00", "2026-12-16T01:00", "2026-12-16T02:00"],
            "wave_height": [0.74, 0.0, null], "wave_period": [8.0, 0.0, 7.9], "wave_direction": [160, 160, 161],
            "swell_wave_height": [0.52, 0.52, 0.5], "swell_wave_period": [9.1, 9.0, 9.0], "swell_wave_direction": [165, 165, 166]
        } }
        """;

    private const string WindJson = """
        { "hourly": {
            "time": ["2026-12-16T00:00", "2026-12-16T01:00", "2026-12-16T02:00"],
            "wind_speed_10m": [3.1, 4.0, 5.5], "wind_direction_10m": [111, 120, 130], "wind_gusts_10m": [5.0, 6.0, 8.0]
        } }
        """;

    private const string TideJson = """
        { "hourly": {
            "time": ["2026-12-16T00:00", "2026-12-16T01:00", "2026-12-16T02:00"],
            "sea_level_height_msl": [-0.37, -0.3, 0.08]
        } }
        """;

    [Fact]
    public async Task Junta_ondas_e_vento_por_hora_em_UTC()
    {
        var (provider, _) = CreateProvider();

        var hours = await provider.GetHourlyAsync(-23.7931, -45.5572, 1, CancellationToken.None);

        Assert.Equal(3, hours.Count);
        Assert.Equal(new DateTime(2026, 12, 16, 0, 0, 0, DateTimeKind.Utc), hours[0].TimeUtc);
        Assert.Equal(DateTimeKind.Utc, hours[0].TimeUtc.Kind);
        Assert.Equal(0.74, hours[0].Values.WaveHeightM);
        Assert.Equal(0.52, hours[0].Values.SwellHeightM);
        Assert.Equal(3.1, hours[0].Values.WindSpeedKmh);
        Assert.Equal(130, hours[2].Values.WindDirectionDeg);
        Assert.Equal(-0.37, hours[0].Values.SeaLevelM);
        Assert.Equal(0.08, hours[2].Values.SeaLevelM);
    }

    [Fact]
    public async Task Se_so_a_mare_falhar_as_ondas_e_o_vento_continuam()
    {
        var (provider, _) = CreateProvider(tideFails: true);

        var hours = await provider.GetHourlyAsync(-23.7931, -45.5572, 1, CancellationToken.None);

        Assert.Equal(0.74, hours[0].Values.WaveHeightM);
        Assert.Equal(3.1, hours[0].Values.WindSpeedKmh);
        Assert.All(hours, h => Assert.Null(h.Values.SeaLevelM));
    }

    [Fact]
    public async Task Onda_e_periodo_zero_viram_sem_dado_e_null_continua_null()
    {
        var (provider, _) = CreateProvider();

        var hours = await provider.GetHourlyAsync(-23.7931, -45.5572, 1, CancellationToken.None);

        Assert.Null(hours[1].Values.WaveHeightM); // 0 m e 0 s = célula em terra
        Assert.Null(hours[1].Values.WavePeriodS);
        Assert.Null(hours[2].Values.WaveHeightM); // a API mandou null
        Assert.Equal(7.9, hours[2].Values.WavePeriodS);
    }

    [Fact]
    public async Task Coordenadas_vao_com_ponto_decimal_mesmo_com_o_Windows_em_portugues()
    {
        var (provider, requests) = CreateProvider(apiKey: "chave-teste");
        var original = CultureInfo.CurrentCulture;
        CultureInfo.CurrentCulture = new CultureInfo("pt-BR");
        try
        {
            await provider.GetHourlyAsync(-23.7931, -45.5572, 2, CancellationToken.None);
        }
        finally
        {
            CultureInfo.CurrentCulture = original;
        }

        Assert.Equal(4, requests.Count); // ondas, vento, maré+água e clima
        Assert.All(requests, url =>
        {
            Assert.Contains("latitude=-23.7931&longitude=-45.5572", url);
            Assert.Contains("timezone=UTC", url);
            Assert.Contains("forecast_days=2", url);
            Assert.Contains("apikey=chave-teste", url);
        });
        Assert.Contains(requests, url => url.Contains("/v1/marine") && url.Contains("models=meteofrance_wave"));
        Assert.Contains(requests, url => url.Contains("/v1/forecast") && url.Contains("wind_speed_unit=kmh"));
        Assert.Contains(requests, url => url.Contains("/v1/marine") && url.Contains("sea_level_height_msl"));
    }

    [Fact]
    public async Task Varias_praias_saem_numa_consulta_so_por_variavel_e_na_mesma_ordem()
    {
        // Com mais de um ponto a Open-Meteo devolve uma lista, na ordem das coordenadas.
        string Many(string one, double first, double second) =>
            "[" + one.Replace("0.74", first.ToString(CultureInfo.InvariantCulture)) + "," +
            one.Replace("0.74", second.ToString(CultureInfo.InvariantCulture)) + "]";
        var requests = new List<string>();
        var handler = new StubHandler(request =>
        {
            var url = request.RequestUri!.ToString();
            lock (requests) requests.Add(url);
            var body = url.Contains("sea_level_height_msl") ? "[" + TideJson + "," + TideJson + "]"
                : url.Contains("/v1/marine") ? Many(MarineJson, 0.5, 1.5)
                : "[" + WindJson + "," + WindJson + "]";
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        });
        var provider = new OpenMeteoForecastProvider(new HttpClient(handler), Options.Create(new OpenMeteoOptions()));

        var result = await provider.GetHourlyManyAsync([(-23.79, -45.56), (-24.01, -46.27)], 2, CancellationToken.None);

        Assert.Equal(4, requests.Count); // ondas, vento, maré e clima: 4 no total, não 4 por praia
        Assert.All(requests, url => Assert.Contains("latitude=-23.79,-24.01", url));
        Assert.Equal(2, result.Count);
        Assert.Equal(0.5, result[0][0].Values.WaveHeightM);
        Assert.Equal(1.5, result[1][0].Values.WaveHeightM);
    }

    private static (OpenMeteoForecastProvider Provider, List<string> Requests) CreateProvider(string? apiKey = null, bool tideFails = false)
    {
        var requests = new List<string>();
        var handler = new StubHandler(request =>
        {
            var url = request.RequestUri!.ToString();
            lock (requests) requests.Add(url);
            if (url.Contains("sea_level_height_msl"))
            {
                return tideFails
                    ? new HttpResponseMessage(HttpStatusCode.InternalServerError)
                    : new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(TideJson, Encoding.UTF8, "application/json") };
            }
            var body = url.Contains("/v1/marine") ? MarineJson : WindJson;
            return new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(body, Encoding.UTF8, "application/json") };
        });
        var provider = new OpenMeteoForecastProvider(new HttpClient(handler), Options.Create(new OpenMeteoOptions { ApiKey = apiKey }));
        return (provider, requests);
    }

    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(respond(request));
    }
}
