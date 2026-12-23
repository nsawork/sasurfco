using Microsoft.Extensions.DependencyInjection;
using SurfCompany.Domain.Forecasts;
using System.Net;
using System.Net.Http.Json;
using SurfCompany.Application.Forecasts;

namespace SurfCompany.Tests.Integration;

public sealed class ForecastEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Previsao_do_pico_comeca_na_hora_atual_e_traz_os_dados()
    {
        var forecast = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/maresias/forecast?days=2", ApiJson.Options);

        Assert.NotNull(forecast);
        Assert.Equal("maresias", forecast.Slug);
        Assert.Equal("Fonte de teste", forecast.Source);
        Assert.False(forecast.IsStale);
        Assert.InRange(forecast.Hours.Count, 24, 49);

        var currentHour = DateTime.UtcNow.AddHours(-1);
        Assert.All(forecast.Hours, h => Assert.True(h.TimeUtc >= currentHour));
        Assert.Equal(1.03, forecast.Hours[0].WaveHeightM); // 1,2 m do modelo × fator de Maresias (86%, comparação com o Surfguru)
        Assert.Equal(8, forecast.Hours[0].WindSpeedKmh);
    }

    [Fact]
    public async Task Previsao_traz_o_clima_da_hora_e_a_agua_do_satelite_com_a_roupa()
    {
        await using (var scope = factory.Services.CreateAsyncScope())
            await scope.ServiceProvider.GetRequiredService<IWaterTemperatureService>().RefreshAsync(CancellationToken.None);

        var forecast = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/maresias/forecast?days=1", ApiJson.Options);

        var hour = forecast!.Hours[0];
        Assert.Equal(26, hour.AirTempC);
        Assert.Equal(20, hour.RainChancePct);
        Assert.Equal(2, hour.WeatherCode);
        Assert.Equal(7, hour.UvIndex);
        Assert.True(hour.IsDay);
        Assert.Equal(25.5, hour.WaterTempC); // do satélite, arredondada em 1 casa
        Assert.Equal("Bermuda ou lycra", hour.Wetsuit);
        Assert.NotNull(forecast.WaterTempMeasuredAtUtc);
    }

    [Fact]
    public async Task Praias_vizinhas_usam_o_fator_de_Sao_Pedro_e_do_Tombo_com_a_propria_altura()
    {
        // Modelo de teste: 1,2 m em todas. São Pedro tem 66% (0,4/0,58 e 0,3/0,48); Tombo 56% (0,4/0,72).
        var iporanga = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/iporanga/forecast?days=1", ApiJson.Options);
        var branca = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/praia-branca/forecast?days=1", ApiJson.Options);
        var asturias = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/asturias/forecast?days=1", ApiJson.Options);

        Assert.Equal(0.79, iporanga!.Hours[0].WaveHeightM);
        Assert.Equal(0.79, branca!.Hours[0].WaveHeightM);
        Assert.Equal(0.67, asturias!.Hours[0].WaveHeightM);
    }

    [Fact]
    public async Task Segunda_consulta_usa_a_previsao_guardada_sem_chamar_o_provedor()
    {
        await _client.GetAsync("/api/spots/itauna/forecast");
        var callsBefore = factory.Forecasts.Calls;

        var response = await _client.GetAsync("/api/spots/itauna/forecast");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(callsBefore, factory.Forecasts.Calls);
    }

    [Fact]
    public async Task Mapa_traz_todos_os_picos_com_as_alturas_alinhadas_as_horas()
    {
        var map = await _client.GetFromJsonAsync<MapForecastDto>("/api/forecast/map?hours=12", ApiJson.Options);

        Assert.NotNull(map);
        Assert.Equal(12, map.TimesUtc.Count);
        Assert.Equal(27, map.Spots.Count);
        Assert.All(map.Spots, s =>
        {
            Assert.Equal(12, s.WaveHeightsM.Count);
            Assert.Equal(12, s.SwellDirectionsDeg.Count);
            Assert.Equal(12, s.WindDirectionsDeg.Count);
            Assert.Equal(12, s.WindSpeedsKmh.Count);
            Assert.Equal(12, s.WindKinds.Count);
        });
        var joaquina = map.Spots.Single(s => s.Slug == "joaquina");
        Assert.Equal(1.2, joaquina.WaveHeightsM[0]); // Joaquina ainda sem comparação: mostra o modelo como é (100%)
        Assert.Equal(165, joaquina.SwellDirectionsDeg[0]); // direção do swell (não a da onda total, 170)
        Assert.Equal(90, joaquina.WindDirectionsDeg[0]);
        Assert.Equal(8, joaquina.WindSpeedsKmh[0]);
        Assert.Equal(WindKind.Maral, joaquina.WindKinds[0]); // Joaquina olha para o leste (95°): vento leste vem do mar
    }

    [Fact]
    public async Task Historico_traz_so_horas_que_ja_passaram()
    {
        await _client.GetAsync("/api/spots/itamambuca/forecast");

        var history = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/itamambuca/forecast/history?days=1", ApiJson.Options);

        Assert.NotNull(history);
        Assert.All(history.Hours, h => Assert.True(h.TimeUtc <= DateTime.UtcNow));
    }

    [Fact]
    public async Task Pico_inexistente_retorna_404()
    {
        var response = await _client.GetAsync("/api/spots/nao-existe/forecast");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Theory]
    [InlineData("/api/spots/maresias/forecast?days=8")]
    [InlineData("/api/forecast/map?hours=0")]
    public async Task Parametros_fora_do_limite_retornam_400(string url)
    {
        var response = await _client.GetAsync(url);
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}

/// <summary>Cenários com o provedor fora do ar (fábrica própria: banco começa sem previsão guardada).</summary>
public sealed class ForecastProviderDownTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Sem_previsao_guardada_e_provedor_fora_retorna_503()
    {
        factory.Forecasts.Fail = true;
        try
        {
            var response = await _client.GetAsync("/api/spots/joaquina/forecast");
            Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        }
        finally
        {
            factory.Forecasts.Fail = false;
        }
    }

    [Fact]
    public async Task Previsao_guardada_velha_volta_na_hora_sem_esperar_o_provedor()
    {
        await _client.GetAsync("/api/spots/itauna/forecast");
        var calls = factory.Forecasts.Calls;
        factory.Clock.Offset = TimeSpan.FromHours(2); // passou de 1 h: quem atualiza é o worker, não o pedido
        try
        {
            var forecast = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/itauna/forecast", ApiJson.Options);

            Assert.Equal(calls, factory.Forecasts.Calls);
            Assert.False(forecast!.IsStale); // menos de 3 h: ainda não é "desatualizada"
        }
        finally
        {
            factory.Clock.Offset = TimeSpan.Zero;
        }
    }

    [Fact]
    public async Task Atualizacao_em_segundo_plano_busca_os_picos_com_mais_de_1_hora()
    {
        await _client.GetAsync("/api/forecast/map?hours=1");
        factory.Clock.Offset = TimeSpan.FromHours(2);
        try
        {
            var calls = factory.Forecasts.Calls;
            await using var scope = factory.Services.CreateAsyncScope();
            await scope.ServiceProvider.GetRequiredService<IForecastService>().RefreshAllSpotsAsync(CancellationToken.None);

            Assert.True(factory.Forecasts.Calls > calls);
        }
        finally
        {
            factory.Clock.Offset = TimeSpan.Zero;
        }
    }

    [Fact]
    public async Task Com_previsao_antiga_e_provedor_fora_mostra_a_antiga_marcada_como_desatualizada()
    {
        await _client.GetAsync("/api/spots/maresias/forecast");
        factory.Forecasts.Fail = true;
        factory.Clock.Offset = TimeSpan.FromHours(12); // ninguém atualizou há mais de 3 h (folga: outro teste adianta o relógio em 2 h)
        try
        {
            var forecast = await _client.GetFromJsonAsync<SpotForecastDto>("/api/spots/maresias/forecast", ApiJson.Options);

            Assert.NotNull(forecast);
            Assert.True(forecast.IsStale);
            Assert.NotEmpty(forecast.Hours);
        }
        finally
        {
            factory.Forecasts.Fail = false;
            factory.Clock.Offset = TimeSpan.Zero;
        }
    }
}
