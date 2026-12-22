using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Spots;

namespace SurfCompany.Tests.Integration;

public sealed class SpotsEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Health_retorna_healthy_com_banco_conectado()
    {
        var response = await _client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Ping_responde_sem_depender_do_banco()
    {
        var response = await _client.GetAsync("/ping");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("pong", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Listar_picos_retorna_os_picos_iniciais()
    {
        var spots = await _client.GetFromJsonAsync<List<SpotDto>>("/api/spots");

        Assert.NotNull(spots);
        Assert.Equal(27, spots.Count);
        Assert.All(spots, s => Assert.Equal("Brasil", s.Country));
        Assert.Contains(spots, s => s.Slug == "maresias");
        Assert.Contains(spots, s => s.Slug == "bonete" && s.Region == "Ilhabela, SP");
        Assert.Contains(spots, s => s.Slug == "sao-pedro" && s.Name == "São Pedro" && s.Region == "Guarujá, SP");
    }

    [Fact]
    public async Task Buscar_pico_por_slug_ignora_maiusculas()
    {
        var spot = await _client.GetFromJsonAsync<SpotDto>("/api/spots/MARESIAS");

        Assert.NotNull(spot);
        Assert.Equal("Maresias", spot.Name);
    }

    [Fact]
    public async Task Pico_inexistente_retorna_404_em_ProblemDetails()
    {
        var response = await _client.GetAsync("/api/spots/nao-existe");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal(404, problem?.Status);
    }

    [Fact]
    public async Task Cors_libera_apenas_origem_configurada()
    {
        var allowed = new HttpRequestMessage(HttpMethod.Get, "/api/spots");
        allowed.Headers.Add("Origin", "http://localhost:5173");
        var blocked = new HttpRequestMessage(HttpMethod.Get, "/api/spots");
        blocked.Headers.Add("Origin", "https://site-malicioso.example");

        var allowedResponse = await _client.SendAsync(allowed);
        var blockedResponse = await _client.SendAsync(blocked);

        Assert.True(allowedResponse.Headers.Contains("Access-Control-Allow-Origin"));
        Assert.False(blockedResponse.Headers.Contains("Access-Control-Allow-Origin"));
    }
}
