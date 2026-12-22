using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SurfCompany.Application.Sessions;
using SurfCompany.Application.Social;

namespace SurfCompany.Tests.Integration;

/// <summary>
/// Visitante sem conta: vê que as postagens existem (feed, perfil público, link direto), mas com cadeado.
/// A API manda só a foto borrada, sem legenda nem comentários; com login, tudo volta ao normal.
/// </summary>
public sealed class VisitorLockTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly byte[] FakeJpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, 2, 3];

    private async Task<(HttpClient Client, TestUser User, SessionDto Session)> PostWithPhotoAndCommentAsync()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        var client = factory.CreateClient().Authenticated(user.AccessToken);
        var startedAt = factory.Clock.GetUtcNow().UtcDateTime.AddHours(-1);
        var photo = new ByteArrayContent(FakeJpeg);
        photo.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
        var form = new MultipartFormDataContent
        {
            { new StringContent("maresias"), "spotSlug" },
            { new StringContent(startedAt.ToString("o", CultureInfo.InvariantCulture)), "startedAtUtc" },
            { new StringContent("Tubo perfeito"), "caption" },
            { photo, "photos", "foto.jpg" },
        };
        var created = await client.PostAsync("/api/sessions", form);
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var session = (await created.Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options))!;
        var comment = await client.PostAsJsonAsync($"/api/sessions/{session.Id}/comments", new AddCommentRequest("Que onda!", null));
        Assert.Equal(HttpStatusCode.Created, comment.StatusCode);
        return (client, user, session);
    }

    private static void AssertLocked(SessionDto locked, SessionDto original)
    {
        Assert.True(locked.IsLocked);
        Assert.Null(locked.Caption);
        Assert.Empty(locked.RecentComments);
        // Só a versão borrada da foto; a original nunca vai para o visitante.
        Assert.Equal(original.PhotoUrls.Select(url => $"{url}?borrada"), locked.PhotoUrls);
        Assert.DoesNotContain(original.PhotoUrls[0], locked.PhotoUrls);
        Assert.Equal(1, locked.CommentCount);
    }

    [Fact]
    public async Task Feed_sem_login_vem_com_cadeado_e_com_login_vem_completo()
    {
        var (client, _, session) = await PostWithPhotoAndCommentAsync();

        var visitor = await factory.CreateClient().GetFromJsonAsync<SessionPage>("/api/feed?tab=explore&pageSize=30", ApiJson.Options);
        AssertLocked(visitor!.Items.Single(s => s.Id == session.Id), session);

        var loggedIn = (await client.GetFromJsonAsync<SessionPage>("/api/feed?tab=explore&pageSize=30", ApiJson.Options))!
            .Items.Single(s => s.Id == session.Id);
        Assert.False(loggedIn.IsLocked);
        Assert.Equal("Tubo perfeito", loggedIn.Caption);
        Assert.Equal(session.PhotoUrls, loggedIn.PhotoUrls);
        Assert.Single(loggedIn.RecentComments);
    }

    [Fact]
    public async Task Perfil_publico_e_link_direto_sem_login_tambem_vem_com_cadeado()
    {
        var (_, user, session) = await PostWithPhotoAndCommentAsync();
        var visitor = factory.CreateClient();

        var profile = await visitor.GetFromJsonAsync<SessionPage>($"/api/profiles/{user.Username}/sessions", ApiJson.Options);
        AssertLocked(profile!.Items.Single(s => s.Id == session.Id), session);

        var detail = await visitor.GetFromJsonAsync<SessionDto>($"/api/sessions/{session.Id}", ApiJson.Options);
        AssertLocked(detail!, session);
    }

    [Fact]
    public async Task Comentarios_sem_login_sao_recusados()
    {
        var (_, _, session) = await PostWithPhotoAndCommentAsync();

        var response = await factory.CreateClient().GetAsync($"/api/sessions/{session.Id}/comments");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
