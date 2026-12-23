using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using SurfCompany.Application.Notifications;
using SurfCompany.Application.Sessions;
using SurfCompany.Application.Social;
using SurfCompany.Domain.Notifications;

namespace SurfCompany.Tests.Integration;

public sealed class NotificationsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private DateTime Now => factory.Clock.GetUtcNow().UtcDateTime;

    private async Task<(HttpClient Client, TestUser User)> LoggedInAsync()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        return (factory.CreateClient().Authenticated(user.AccessToken), user);
    }

    private async Task<SessionDto> PostSessionAsync(HttpClient client)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent("maresias"), "spotSlug" },
            { new StringContent(Now.AddHours(-1).ToString("o", CultureInfo.InvariantCulture)), "startedAtUtc" },
        };
        var response = await client.PostAsync("/api/sessions", form);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options))!;
    }

    private static async Task<NotificationListDto> ListAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<NotificationListDto>("/api/me/notifications", ApiJson.Options))!;

    private static async Task<int> UnreadAsync(HttpClient client) =>
        (await client.GetFromJsonAsync<UnreadCountDto>("/api/me/notifications/unread-count", ApiJson.Options))!.Count;

    private static async Task<CommentDto> CommentAsync(HttpClient client, Guid sessionId, string text, Guid? parent = null, decimal? score = null)
    {
        var response = await client.PostAsJsonAsync($"/api/sessions/{sessionId}/comments", new AddCommentRequest(text, score, parent));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<CommentDto>(ApiJson.Options))!;
    }

    [Fact]
    public async Task Avisos_exigem_login()
    {
        var anonymous = factory.CreateClient();
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/me/notifications")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.GetAsync("/api/me/notifications/unread-count")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await anonymous.PostAsync("/api/me/notifications/read-all", null)).StatusCode);
    }

    [Fact]
    public async Task Curtir_comentar_e_dar_nota_avisam_o_dono_e_nada_vai_para_si_mesmo()
    {
        var (owner, _) = await LoggedInAsync();
        var (caio, caioUser) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);

        // O próprio dono curtindo e comentando não gera aviso.
        await owner.PutAsync($"/api/sessions/{session.Id}/like", null);
        await CommentAsync(owner, session.Id, "minha sessão");
        Assert.Empty((await ListAsync(owner)).Items);

        await caio.PutAsync($"/api/sessions/{session.Id}/like", null);
        await CommentAsync(caio, session.Id, "que tubo!");
        await caio.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(8.5m));

        var list = await ListAsync(owner);
        Assert.Equal(3, list.UnreadCount);
        Assert.All(list.Items, n => Assert.Equal(caioUser.Username, n.Actor!.Username));
        Assert.Contains(list.Items, n => n.Type == NotificationType.SessionLiked && n.SessionId == session.Id && n.SessionSpotName == "Maresias");
        Assert.Contains(list.Items, n => n.Type == NotificationType.SessionCommented && n.CommentText == "que tubo!");
        Assert.Contains(list.Items, n => n.Type == NotificationType.SessionScored && n.Score == 8.5m);
        Assert.Empty((await ListAsync(caio)).Items); // ninguém vê os avisos de outra pessoa
    }

    [Fact]
    public async Task Descurtir_apaga_o_aviso_e_mudar_a_nota_nao_duplica()
    {
        var (owner, _) = await LoggedInAsync();
        var (caio, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);

        await caio.PutAsync($"/api/sessions/{session.Id}/like", null);
        await caio.PutAsync($"/api/sessions/{session.Id}/like", null); // curtir de novo não duplica
        await caio.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(6m));
        await caio.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(9m));
        await caio.DeleteAsync($"/api/sessions/{session.Id}/like");

        var list = await ListAsync(owner);
        var score = Assert.Single(list.Items);
        Assert.Equal(NotificationType.SessionScored, score.Type);
        Assert.Equal(9m, score.Score);

        await caio.DeleteAsync($"/api/sessions/{session.Id}/score");
        Assert.Empty((await ListAsync(owner)).Items);
    }

    [Fact]
    public async Task Curtidas_na_mesma_sessao_chegam_juntas()
    {
        var (owner, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);
        string? last = null;
        for (var i = 0; i < 4; i++)
        {
            var (fan, fanUser) = await LoggedInAsync();
            factory.Clock.Offset += TimeSpan.FromSeconds(1); // ordem garantida
            await fan.PutAsync($"/api/sessions/{session.Id}/like", null);
            last = fanUser.Username;
        }

        var list = await ListAsync(owner);
        var likes = Assert.Single(list.Items);
        Assert.Equal(last, likes.Actor!.Username); // quem curtiu por último aparece
        Assert.Equal(3, likes.OthersCount);        // "e mais 3"
        Assert.Equal(1, list.UnreadCount);
    }

    [Fact]
    public async Task Resposta_avisa_quem_foi_respondido_e_apagar_o_comentario_apaga_os_avisos()
    {
        var (owner, _) = await LoggedInAsync();
        var (bia, _) = await LoggedInAsync();
        var (caio, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);

        var question = await CommentAsync(bia, session.Id, "tava bom?");
        await CommentAsync(caio, session.Id, "tava sim", question.Id);
        await caio.PutAsync($"/api/comments/{question.Id}/like", null);

        var biaList = await ListAsync(bia);
        Assert.Contains(biaList.Items, n => n.Type == NotificationType.CommentReplied && n.CommentText == "tava sim");
        Assert.Contains(biaList.Items, n => n.Type == NotificationType.CommentLiked && n.CommentId == question.Id);
        // O dono recebe os dois comentários na sessão dele.
        Assert.Equal(2, (await ListAsync(owner)).Items.Count(n => n.Type == NotificationType.SessionCommented));

        Assert.Equal(HttpStatusCode.NoContent, (await bia.DeleteAsync($"/api/comments/{question.Id}")).StatusCode);
        Assert.Empty((await ListAsync(bia)).Items);
        Assert.Empty((await ListAsync(owner)).Items); // a resposta saiu junto, e o aviso dela também
    }

    [Fact]
    public async Task Seguir_e_amizade_avisam_e_desfazer_apaga()
    {
        var (ana, anaUser) = await LoggedInAsync();
        var (caio, _) = await LoggedInAsync();

        await caio.PutAsync($"/api/users/{anaUser.Username}/follow", null);
        await caio.PostAsync($"/api/users/{anaUser.Username}/friend-request", null);
        var anaList = await ListAsync(ana);
        Assert.Contains(anaList.Items, n => n.Type == NotificationType.NewFollower);
        Assert.Contains(anaList.Items, n => n.Type == NotificationType.FriendRequest);

        await caio.DeleteAsync($"/api/users/{anaUser.Username}/follow");
        Assert.DoesNotContain((await ListAsync(ana)).Items, n => n.Type == NotificationType.NewFollower);

        // Aceitar: quem pediu recebe "aceitou", e o pedido sai da lista de quem aceitou.
        var request = (await ana.GetFromJsonAsync<List<FriendRequestDto>>("/api/me/friend-requests", ApiJson.Options))!.Single();
        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsync($"/api/friend-requests/{request.Id}/accept", null)).StatusCode);
        Assert.DoesNotContain((await ListAsync(ana)).Items, n => n.Type == NotificationType.FriendRequest);
        var accepted = Assert.Single((await ListAsync(caio)).Items);
        Assert.Equal(NotificationType.FriendAccepted, accepted.Type);
        Assert.Equal(anaUser.Username, accepted.Actor!.Username);
    }

    [Fact]
    public async Task Ler_todas_zera_o_contador()
    {
        var (owner, _) = await LoggedInAsync();
        var (caio, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);
        await caio.PutAsync($"/api/sessions/{session.Id}/like", null);
        await CommentAsync(caio, session.Id, "boa!");

        Assert.Equal(2, await UnreadAsync(owner));
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PostAsync("/api/me/notifications/read-all", null)).StatusCode);
        Assert.Equal(0, await UnreadAsync(owner));
        Assert.All((await ListAsync(owner)).Items, n => Assert.True(n.IsRead));
    }

    [Fact]
    public async Task Alerta_do_mar_avisa_quem_tem_praia_favorita_uma_vez_por_dia()
    {
        var (fan, _) = await LoggedInAsync();
        var (noFavorites, _) = await LoggedInAsync();
        Assert.Equal(HttpStatusCode.NoContent, (await fan.PutAsync("/api/me/favorites/maresias", null)).StatusCode);

        await RunSeaAlertAsync();
        await RunSeaAlertAsync(); // rodar de novo no mesmo dia não duplica

        var alert = Assert.Single((await ListAsync(fan)).Items);
        Assert.Equal(NotificationType.SeaAlert, alert.Type);
        Assert.Null(alert.Actor);
        Assert.Equal("maresias", alert.SeaAlert!.SpotSlug);
        Assert.Equal("Maresias", alert.SeaAlert.SpotName);
        Assert.Equal(1.0, alert.SeaAlert.WaveHeightM); // 1,2 m do modelo de teste × fator de Maresias (86%) = 1,03, guardado com 1 casa
        // É amanhã, de dia, no horário de Brasília.
        var local = alert.SeaAlert.TimeUtc.AddHours(-3);
        Assert.Equal(Now.AddHours(-3).Date.AddDays(1), local.Date);
        Assert.InRange(local.Hour, 6, 17);
        Assert.Empty((await ListAsync(noFavorites)).Items);
    }

    private async Task RunSeaAlertAsync()
    {
        await using var scope = factory.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<ISeaAlertService>().RunAsync(CancellationToken.None);
    }
}
