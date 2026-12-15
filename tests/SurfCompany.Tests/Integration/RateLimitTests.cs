using System.Net;
using System.Net.Http.Json;
using SurfCompany.Application.Auth;

namespace SurfCompany.Tests.Integration;

/// <summary>Fábrica com limite baixo (3 por minuto) só para este teste.</summary>
public sealed class LowRateLimitApiFactory : ApiFactory
{
    protected override int AuthPermitPerMinute => 3;
}

public sealed class RateLimitTests(LowRateLimitApiFactory factory) : IClassFixture<LowRateLimitApiFactory>
{
    [Fact]
    public async Task Excesso_de_tentativas_de_login_retorna_429()
    {
        var client = factory.CreateClient();
        var statuses = new List<HttpStatusCode>();

        for (var i = 0; i < 4; i++)
        {
            var response = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("alguem@teste.dev", "Qualquer123"));
            statuses.Add(response.StatusCode);
        }

        Assert.All(statuses.Take(3), s => Assert.Equal(HttpStatusCode.Unauthorized, s));
        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[3]);
    }
}
