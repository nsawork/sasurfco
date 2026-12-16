using System.Net;
using System.Net.Http.Json;
using SurfCompany.Application.Spots;

namespace SurfCompany.Tests.Integration;

public sealed class FavoritesEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Favoritos_exigem_login()
    {
        var client = factory.CreateClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await client.GetAsync("/api/me/favorites")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PutAsync("/api/me/favorites/maresias", null)).StatusCode);
    }

    [Fact]
    public async Task Marcar_listar_e_desmarcar_favorito()
    {
        var client = factory.CreateClient();
        client.Authenticated((await factory.CreateClient().RegisterUserAsync()).AccessToken);

        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsync("/api/me/favorites/maresias", null)).StatusCode);
        // Repetir não dá erro nem duplica.
        Assert.Equal(HttpStatusCode.NoContent, (await client.PutAsync("/api/me/favorites/maresias", null)).StatusCode);

        var favorites = await client.GetFromJsonAsync<List<SpotDto>>("/api/me/favorites");
        Assert.Single(favorites!, s => s.Slug == "maresias");

        Assert.Equal(HttpStatusCode.NoContent, (await client.DeleteAsync("/api/me/favorites/maresias")).StatusCode);
        Assert.Empty((await client.GetFromJsonAsync<List<SpotDto>>("/api/me/favorites"))!);
    }

    [Fact]
    public async Task Cada_usuario_ve_so_os_proprios_favoritos()
    {
        var ana = factory.CreateClient().Authenticated((await factory.CreateClient().RegisterUserAsync()).AccessToken);
        var bia = factory.CreateClient().Authenticated((await factory.CreateClient().RegisterUserAsync()).AccessToken);

        await ana.PutAsync("/api/me/favorites/joaquina", null);

        Assert.Empty((await bia.GetFromJsonAsync<List<SpotDto>>("/api/me/favorites"))!);
    }

    [Fact]
    public async Task Favoritar_pico_inexistente_retorna_404()
    {
        var client = factory.CreateClient().Authenticated((await factory.CreateClient().RegisterUserAsync()).AccessToken);

        var response = await client.PutAsync("/api/me/favorites/nao-existe", null);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
