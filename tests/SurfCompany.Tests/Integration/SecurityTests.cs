using System.Net;
using System.Net.Http.Json;
using SurfCompany.Application.Profiles;

namespace SurfCompany.Tests.Integration;

/// <summary>Fábrica com limite baixo de envios (2 por minuto) só para este teste.</summary>
public sealed class LowUploadsApiFactory : ApiFactory
{
    protected override int UploadsPermitPerMinute => 2;
}

public sealed class UploadsRateLimitTests(LowUploadsApiFactory factory) : IClassFixture<LowUploadsApiFactory>
{
    [Fact]
    public async Task Excesso_de_envios_por_usuario_retorna_429()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        var client = factory.CreateClient().Authenticated(user.AccessToken);
        var statuses = new List<HttpStatusCode>();

        for (var i = 0; i < 3; i++)
            statuses.Add((await client.PutAsJsonAsync("/api/me/profile", new UpdateProfileRequest(user.Username, $"Nome {i}", null))).StatusCode);

        Assert.All(statuses.Take(2), s => Assert.Equal(HttpStatusCode.OK, s));
        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[2]);
    }
}

public sealed class SecurityHeadersTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Theory]
    [InlineData("/api/spots")]
    [InlineData("/api/spots/nao-existe")] // vale também para respostas de erro
    public async Task Respostas_trazem_os_cabecalhos_de_seguranca(string path)
    {
        var response = await factory.CreateClient().GetAsync(path);

        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Equal("no-referrer", response.Headers.GetValues("Referrer-Policy").Single());
        Assert.Contains("frame-ancestors 'none'", response.Headers.GetValues("Content-Security-Policy").Single());
    }
}
