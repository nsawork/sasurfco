using System.Net;
using System.Net.Http.Json;
using SurfCompany.Application.Notifications;

namespace SurfCompany.Tests.Integration;

public sealed class InternalEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private HttpRequestMessage SeaAlerts(string? key)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, "/internal/sea-alerts");
        if (key is not null) request.Headers.Add("X-Internal-Key", key);
        return request;
    }

    [Theory]
    [InlineData(null)]
    [InlineData("chave-errada")]
    [InlineData("")]
    public async Task Alerta_do_mar_sem_a_chave_certa_e_recusado(string? key)
    {
        var response = await factory.CreateClient().SendAsync(SeaAlerts(key));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Alerta_do_mar_com_a_chave_roda_e_nao_duplica_no_mesmo_dia()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        var client = factory.CreateClient().Authenticated(user.AccessToken);
        await client.PutAsync("/api/me/favorites/maresias", null);

        var first = await factory.CreateClient().SendAsync(SeaAlerts(ApiFactory.TestInternalKey));
        var second = await factory.CreateClient().SendAsync(SeaAlerts(ApiFactory.TestInternalKey));

        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var alerts = (await client.GetFromJsonAsync<NotificationListDto>("/api/me/notifications", ApiJson.Options))!.Items;
        Assert.Single(alerts, n => n.SeaAlert is not null);
    }
}
