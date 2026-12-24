using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SurfCompany.Application.Auth;
using SurfCompany.Application.Notifications;
using SurfCompany.Domain.Notifications;
using SurfCompany.Application.Sessions;
using SurfCompany.Application.Social;

namespace SurfCompany.Tests.Integration;

public sealed class AccountDeletionTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly byte[] FakeJpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, 2, 3];

    private DateTime Now => factory.Clock.GetUtcNow().UtcDateTime;

    private async Task<(HttpClient Client, TestUser User)> LoggedInAsync()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        return (factory.CreateClient().Authenticated(user.AccessToken), user);
    }

    private async Task<SessionDto> PostSessionAsync(HttpClient client, bool withPhoto = false)
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent("maresias"), "spotSlug" },
            { new StringContent(Now.AddHours(-1).ToString("o", CultureInfo.InvariantCulture)), "startedAtUtc" },
        };
        if (withPhoto)
        {
            var file = new ByteArrayContent(FakeJpeg);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
            form.Add(file, "photos", "foto.jpg");
        }
        var response = await client.PostAsync("/api/sessions", form);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options))!;
    }

    private static Task<HttpResponseMessage> DeleteAccountAsync(HttpClient client, string password) =>
        client.SendAsync(new HttpRequestMessage(HttpMethod.Delete, "/api/me") { Content = JsonContent.Create(new DeleteAccountRequest(password)) });

    [Fact]
    public async Task Apagar_conta_exige_login_e_a_senha_certa()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await DeleteAccountAsync(factory.CreateClient(), "qualquer")).StatusCode);

        var (client, user) = await LoggedInAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await DeleteAccountAsync(client, "senha-errada-123")).StatusCode);
        // Continua existindo.
        Assert.Equal(HttpStatusCode.OK, (await factory.CreateClient().GetAsync($"/api/profiles/{user.Username}")).StatusCode);
    }

    [Fact]
    public async Task Apagar_conta_remove_tudo_da_pessoa_e_nada_dos_outros()
    {
        var (gone, goneUser) = await LoggedInAsync();
        var (stays, staysUser) = await LoggedInAsync();

        // A conta que vai sumir: sessão com foto, comentário, resposta recebida, curtidas, nota, seguir, amizade, favorita.
        var goneSession = await PostSessionAsync(gone, withPhoto: true);
        var staysSession = await PostSessionAsync(stays);
        var goneComment = await (await gone.PostAsJsonAsync($"/api/sessions/{staysSession.Id}/comments", new AddCommentRequest("boa!", null)))
            .Content.ReadFromJsonAsync<CommentDto>(ApiJson.Options);
        await stays.PostAsJsonAsync($"/api/sessions/{staysSession.Id}/comments", new AddCommentRequest("valeu", null, goneComment!.Id));
        var staysOwnComment = await stays.PostAsJsonAsync($"/api/sessions/{staysSession.Id}/comments", new AddCommentRequest("comentário que fica", null));
        await stays.PostAsJsonAsync($"/api/sessions/{goneSession.Id}/comments", new AddCommentRequest("na sessão que some", null));
        await gone.PutAsync($"/api/sessions/{staysSession.Id}/like", null);
        await gone.PutAsJsonAsync($"/api/sessions/{staysSession.Id}/score", new ScoreRequest(9m));
        await stays.PutAsync($"/api/sessions/{goneSession.Id}/like", null);
        await gone.PutAsync($"/api/users/{staysUser.Username}/follow", null);
        await stays.PutAsync($"/api/users/{goneUser.Username}/follow", null);
        await gone.PostAsync($"/api/users/{staysUser.Username}/friend-request", null);
        await gone.PutAsync("/api/me/favorites/maresias", null);
        var summary = await gone.GetFromJsonAsync<AccountDataDto>("/api/me/data-summary", ApiJson.Options);
        Assert.Equal(new AccountDataDto(1, 1, 1), summary); // 1 sessão, 1 foto, 1 comentário
        var photoId = goneSession.PhotoUrls.Single().Replace("https://imagens.teste/", "").Replace(".jpg", "");

        var response = await DeleteAccountAsync(gone, goneUser.Password);
        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);

        // A conta sumiu: não entra mais, perfil e sessão dão 404, e a foto foi mandada apagar no armazenamento.
        var login = await factory.CreateClient().PostAsJsonAsync("/api/auth/login", new LoginRequest(goneUser.Email, goneUser.Password));
        Assert.Equal(HttpStatusCode.Unauthorized, login.StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stays.GetAsync($"/api/profiles/{goneUser.Username}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await stays.GetAsync($"/api/sessions/{goneSession.Id}")).StatusCode);
        Assert.Contains(photoId, factory.Images.Deleted);

        // O que era da outra pessoa continua; só os rastros da conta apagada saíram.
        var session = await stays.GetFromJsonAsync<SessionDto>($"/api/sessions/{staysSession.Id}", ApiJson.Options);
        Assert.Equal(0, session!.LikeCount);
        Assert.Equal(0, session.ScoreCount);
        var comments = await stays.GetFromJsonAsync<List<CommentDto>>($"/api/sessions/{staysSession.Id}/comments", ApiJson.Options);
        Assert.Equal("comentário que fica", Assert.Single(comments!).Text); // o comentário dela e a resposta a ele saíram
        Assert.Equal(HttpStatusCode.Created, staysOwnComment.StatusCode);

        var stats = await stays.GetFromJsonAsync<UserStatsDto>($"/api/profiles/{staysUser.Username}/stats", ApiJson.Options);
        Assert.Equal(0, stats!.Followers);
        Assert.Equal(0, stats.Following);
        Assert.Empty((await stays.GetFromJsonAsync<List<FriendRequestDto>>("/api/me/friend-requests", ApiJson.Options))!);
        var notifications = await stays.GetFromJsonAsync<NotificationListDto>("/api/me/notifications", ApiJson.Options);
        // Avisos que a conta apagada tinha gerado também saíram (sobram só as conquistas da própria sessão).
        Assert.All(notifications!.Items, n => Assert.Equal(NotificationType.Achievement, n.Type));
    }
}
