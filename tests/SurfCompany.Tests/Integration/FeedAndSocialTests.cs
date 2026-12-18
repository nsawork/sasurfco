using System.Globalization;
using System.Net;
using System.Net.Http.Json;
using SurfCompany.Application.Sessions;
using SurfCompany.Application.Social;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Tests.Integration;

public sealed class FeedAndSocialTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private DateTime Now => factory.Clock.GetUtcNow().UtcDateTime;

    private async Task<(HttpClient Client, TestUser User)> LoggedInAsync()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        return (factory.CreateClient().Authenticated(user.AccessToken), user);
    }

    private async Task<SessionDto> PostSessionAsync(HttpClient client, string visibility = "Public")
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent("maresias"), "spotSlug" },
            { new StringContent(Now.AddHours(-1).ToString("o", CultureInfo.InvariantCulture)), "startedAtUtc" },
            { new StringContent(visibility), "visibility" },
        };
        var response = await client.PostAsync("/api/sessions", form);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options))!;
    }

    private static async Task<SessionPage> FeedAsync(HttpClient client, string tab = "explore") =>
        (await client.GetFromJsonAsync<SessionPage>($"/api/feed?tab={tab}&pageSize=30", ApiJson.Options))!;

    [Fact]
    public async Task Feed_traz_os_5_comentarios_mais_recentes_com_o_autor()
    {
        var (owner, _) = await LoggedInAsync();
        var (friend, friendUser) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);
        for (var i = 1; i <= 6; i++)
        {
            var sent = await friend.PostAsJsonAsync($"/api/sessions/{session.Id}/comments", new AddCommentRequest($"Comentário {i}", null));
            Assert.Equal(HttpStatusCode.Created, sent.StatusCode);
        }

        var inFeed = (await FeedAsync(owner)).Items.Single(s => s.Id == session.Id);
        Assert.Equal(6, inFeed.CommentCount);
        Assert.Equal(["Comentário 6", "Comentário 5", "Comentário 4", "Comentário 3", "Comentário 2"], inFeed.RecentComments.Select(c => c.Text));
        Assert.All(inFeed.RecentComments, c => Assert.Equal(friendUser.Username, c.Author.Username));
    }

    [Fact]
    public async Task Explore_mostra_publicas_de_todos_e_esconde_as_privadas()
    {
        var (ana, _) = await LoggedInAsync();
        var pub = await PostSessionAsync(ana);
        var priv = await PostSessionAsync(ana, "Private");

        var anonymous = await FeedAsync(factory.CreateClient());
        Assert.Contains(anonymous.Items, s => s.Id == pub.Id);
        Assert.DoesNotContain(anonymous.Items, s => s.Id == priv.Id);
    }

    [Fact]
    public async Task Seguindo_exige_login_e_so_traz_quem_eu_sigo_e_as_minhas()
    {
        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().GetAsync("/api/feed?tab=following")).StatusCode);

        var (me, _) = await LoggedInAsync();
        var (followed, followedUser) = await LoggedInAsync();
        var (stranger, _) = await LoggedInAsync();
        var mine = await PostSessionAsync(me);
        var theirs = await PostSessionAsync(followed);
        var strangers = await PostSessionAsync(stranger);

        Assert.Equal(HttpStatusCode.OK, (await me.PutAsync($"/api/users/{followedUser.Username}/follow", null)).StatusCode);

        var ids = (await FeedAsync(me, "following")).Items.Select(s => s.Id).ToList();
        Assert.Contains(mine.Id, ids);
        Assert.Contains(theirs.Id, ids);
        Assert.DoesNotContain(strangers.Id, ids);
    }

    [Fact]
    public async Task Curtir_duas_vezes_conta_uma_e_descurtir_remove()
    {
        var (owner, _) = await LoggedInAsync();
        var (fan, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);

        await fan.PutAsync($"/api/sessions/{session.Id}/like", null);
        await fan.PutAsync($"/api/sessions/{session.Id}/like", null);
        var liked = await fan.GetFromJsonAsync<SessionDto>($"/api/sessions/{session.Id}", ApiJson.Options);
        Assert.Equal(1, liked!.LikeCount);
        Assert.True(liked.LikedByMe);

        Assert.Equal(HttpStatusCode.NoContent, (await fan.DeleteAsync($"/api/sessions/{session.Id}/like")).StatusCode);
        var unliked = await fan.GetFromJsonAsync<SessionDto>($"/api/sessions/{session.Id}", ApiJson.Options);
        Assert.Equal(0, unliked!.LikeCount);
        Assert.False(unliked.LikedByMe);
    }

    [Fact]
    public async Task Nao_da_para_curtir_sessao_privada_de_outra_pessoa()
    {
        var (owner, _) = await LoggedInAsync();
        var (other, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner, "Private");
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutAsync($"/api/sessions/{session.Id}/like", null)).StatusCode);
    }

    [Fact]
    public async Task Comentario_com_nota_editar_e_apagar_com_permissoes()
    {
        var (owner, _) = await LoggedInAsync();
        var (judge, judgeUser) = await LoggedInAsync();
        var (stranger, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);

        var created = await judge.PostAsJsonAsync($"/api/sessions/{session.Id}/comments", new AddCommentRequest("Linda batida!", 7.5m));
        Assert.Equal(HttpStatusCode.Created, created.StatusCode);
        var comment = (await created.Content.ReadFromJsonAsync<CommentDto>(ApiJson.Options))!;
        Assert.Equal(judgeUser.Username, comment.Author.Username);
        Assert.Equal(7.5m, comment.AuthorScore);

        Assert.Equal(HttpStatusCode.Forbidden, (await stranger.PutAsJsonAsync($"/api/comments/{comment.Id}", new EditCommentRequest("hack"))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await stranger.DeleteAsync($"/api/comments/{comment.Id}")).StatusCode);

        var edited = await (await judge.PutAsJsonAsync($"/api/comments/{comment.Id}", new EditCommentRequest("Linda batida de backside!")))
            .Content.ReadFromJsonAsync<CommentDto>(ApiJson.Options);
        Assert.Equal("Linda batida de backside!", edited!.Text);

        // O dono da sessão pode apagar comentários no próprio post.
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/comments/{comment.Id}")).StatusCode);
        var comments = await owner.GetFromJsonAsync<List<CommentDto>>($"/api/sessions/{session.Id}/comments", ApiJson.Options);
        Assert.Empty(comments!);
    }

    [Fact]
    public async Task Respostas_ficam_presas_ao_comentario_e_saem_junto_com_ele()
    {
        var (owner, _) = await LoggedInAsync();
        var (friend, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);
        async Task<CommentDto> PostAsync(HttpClient who, string text, Guid? parent = null) =>
            (await (await who.PostAsJsonAsync($"/api/sessions/{session.Id}/comments", new AddCommentRequest(text, null, parent)))
                .Content.ReadFromJsonAsync<CommentDto>(ApiJson.Options))!;

        var question = await PostAsync(friend, "Que horas você entrou?");
        var answer = await PostAsync(owner, "Às 6h!", question.Id);
        var replyToReply = await PostAsync(friend, "Valeu!", answer.Id);
        Assert.Null(question.ParentId);
        Assert.Equal(question.Id, answer.ParentId);
        Assert.Equal(question.Id, replyToReply.ParentId); // um nível só: vai para o comentário de cima

        // Responder um comentário de outra sessão não vale.
        var other = await PostSessionAsync(owner);
        var wrong = await owner.PostAsJsonAsync($"/api/sessions/{other.Id}/comments", new AddCommentRequest("oi", null, question.Id));
        Assert.Equal(HttpStatusCode.NotFound, wrong.StatusCode);

        Assert.Equal(HttpStatusCode.NoContent, (await friend.DeleteAsync($"/api/comments/{question.Id}")).StatusCode);
        Assert.Empty((await owner.GetFromJsonAsync<List<CommentDto>>($"/api/sessions/{session.Id}/comments", ApiJson.Options))!);
    }

    [Fact]
    public async Task Curtir_comentario_uma_vez_por_pessoa()
    {
        var (owner, _) = await LoggedInAsync();
        var (friend, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);
        var comment = (await (await friend.PostAsJsonAsync($"/api/sessions/{session.Id}/comments", new AddCommentRequest("Show!", null)))
            .Content.ReadFromJsonAsync<CommentDto>(ApiJson.Options))!;

        Assert.Equal(HttpStatusCode.Unauthorized, (await factory.CreateClient().PutAsync($"/api/comments/{comment.Id}/like", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PutAsync($"/api/comments/{comment.Id}/like", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PutAsync($"/api/comments/{comment.Id}/like", null)).StatusCode);

        var seen = Assert.Single((await owner.GetFromJsonAsync<List<CommentDto>>($"/api/sessions/{session.Id}/comments", ApiJson.Options))!);
        Assert.Equal(1, seen.LikeCount);
        Assert.True(seen.LikedByMe);

        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/comments/{comment.Id}/like")).StatusCode);
        seen = Assert.Single((await owner.GetFromJsonAsync<List<CommentDto>>($"/api/sessions/{session.Id}/comments", ApiJson.Options))!);
        Assert.Equal(0, seen.LikeCount);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.PutAsync($"/api/comments/{Guid.NewGuid()}/like", null)).StatusCode);
    }

    [Fact]
    public async Task Media_dos_juizes_com_duas_casas_e_regras_da_nota()
    {
        var (owner, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);

        // Dono não é juiz da própria sessão; nota fora de 0-10 ou com 2 casas é recusada.
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(8m))).StatusCode);

        ScoreSummaryDto? summary = null;
        foreach (var score in new[] { 6.5m, 7.0m, 6.8m })
        {
            var (judge, _) = await LoggedInAsync();
            Assert.Equal(HttpStatusCode.BadRequest, (await judge.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(6.55m))).StatusCode);
            var response = await judge.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(score));
            summary = await response.Content.ReadFromJsonAsync<ScoreSummaryDto>(ApiJson.Options);
            Assert.Equal(score, summary!.MyScore);
        }

        Assert.Equal(6.77m, summary!.Average); // (6,5 + 7,0 + 6,8) / 3 = 6,766... -> 6,77
        Assert.Equal(3, summary.Count);
        var dto = await owner.GetFromJsonAsync<SessionDto>($"/api/sessions/{session.Id}", ApiJson.Options);
        Assert.Equal(6.77m, dto!.ScoreAverage);
        Assert.Equal(3, dto.ScoreCount);
    }

    [Fact]
    public async Task Juiz_pode_mudar_a_nota_sem_duplicar()
    {
        var (owner, _) = await LoggedInAsync();
        var (judge, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);

        await judge.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(5m));
        var summary = await (await judge.PutAsJsonAsync($"/api/sessions/{session.Id}/score", new ScoreRequest(9.5m)))
            .Content.ReadFromJsonAsync<ScoreSummaryDto>(ApiJson.Options);

        Assert.Equal(1, summary!.Count);
        Assert.Equal(9.5m, summary.Average);
    }

    [Fact]
    public async Task Denunciar_repetido_nao_duplica()
    {
        var (owner, _) = await LoggedInAsync();
        var (reporter, _) = await LoggedInAsync();
        var session = await PostSessionAsync(owner);
        var report = new ReportRequest(ReportTarget.Session, session.Id, "Conteúdo ofensivo");

        Assert.Equal(HttpStatusCode.NoContent, (await reporter.PostAsJsonAsync("/api/reports", report, ApiJson.Options)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await reporter.PostAsJsonAsync("/api/reports", report, ApiJson.Options)).StatusCode);
    }

    [Fact]
    public async Task Seguir_a_si_mesmo_e_recusado_e_seguir_aparece_na_relacao()
    {
        var (me, meUser) = await LoggedInAsync();
        var (_, otherUser) = await LoggedInAsync();

        Assert.Equal(HttpStatusCode.BadRequest, (await me.PutAsync($"/api/users/{meUser.Username}/follow", null)).StatusCode);

        var rel = await (await me.PutAsync($"/api/users/{otherUser.Username}/follow", null)).Content.ReadFromJsonAsync<RelationshipDto>(ApiJson.Options);
        Assert.True(rel!.Following);
        Assert.False(rel.FollowsMe);

        rel = await (await me.DeleteAsync($"/api/users/{otherUser.Username}/follow")).Content.ReadFromJsonAsync<RelationshipDto>(ApiJson.Options);
        Assert.False(rel!.Following);
    }

    [Fact]
    public async Task Aceitar_amizade_faz_os_dois_se_seguirem()
    {
        var (ana, anaUser) = await LoggedInAsync();
        var (bia, biaUser) = await LoggedInAsync();

        var sent = await (await ana.PostAsync($"/api/users/{biaUser.Username}/friend-request", null)).Content.ReadFromJsonAsync<RelationshipDto>(ApiJson.Options);
        Assert.Equal(FriendshipState.PendingSent, sent!.Friendship);
        // Pedir de novo não duplica.
        Assert.Equal(HttpStatusCode.OK, (await ana.PostAsync($"/api/users/{biaUser.Username}/friend-request", null)).StatusCode);

        var requests = await bia.GetFromJsonAsync<List<FriendRequestDto>>("/api/me/friend-requests", ApiJson.Options);
        var request = Assert.Single(requests!);
        Assert.Equal(anaUser.Username, request.From.Username);

        // Só quem recebeu pode aceitar: para a Ana, o pedido "não existe".
        Assert.Equal(HttpStatusCode.NotFound, (await ana.PostAsync($"/api/friend-requests/{request.Id}/accept", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await bia.PostAsync($"/api/friend-requests/{request.Id}/accept", null)).StatusCode);

        var rel = await ana.GetFromJsonAsync<RelationshipDto>($"/api/users/{biaUser.Username}/relationship", ApiJson.Options);
        Assert.Equal(FriendshipState.Friends, rel!.Friendship);
        Assert.True(rel.Following);
        Assert.True(rel.FollowsMe);

        var stats = await ana.GetFromJsonAsync<UserStatsDto>($"/api/profiles/{anaUser.Username}/stats", ApiJson.Options);
        Assert.Equal(1, stats!.Friends);
        Assert.Equal(1, stats.Followers);
        Assert.Equal(1, stats.Following);

        // Desfazer a amizade mantém quem segue seguindo.
        rel = await (await ana.DeleteAsync($"/api/users/{biaUser.Username}/friend")).Content.ReadFromJsonAsync<RelationshipDto>(ApiJson.Options);
        Assert.Equal(FriendshipState.None, rel!.Friendship);
        Assert.True(rel.Following);
    }

    [Fact]
    public async Task Pedir_amizade_de_volta_aceita_na_hora_e_recusar_apaga_o_pedido()
    {
        var (ana, anaUser) = await LoggedInAsync();
        var (bia, biaUser) = await LoggedInAsync();
        var (caio, caioUser) = await LoggedInAsync();

        await ana.PostAsync($"/api/users/{biaUser.Username}/friend-request", null);
        var back = await (await bia.PostAsync($"/api/users/{anaUser.Username}/friend-request", null)).Content.ReadFromJsonAsync<RelationshipDto>(ApiJson.Options);
        Assert.Equal(FriendshipState.Friends, back!.Friendship);

        await caio.PostAsync($"/api/users/{anaUser.Username}/friend-request", null);
        var received = await ana.GetFromJsonAsync<RelationshipDto>($"/api/users/{caioUser.Username}/relationship", ApiJson.Options);
        Assert.Equal(FriendshipState.PendingReceived, received!.Friendship);
        Assert.Equal(HttpStatusCode.NoContent, (await ana.PostAsync($"/api/friend-requests/{received.FriendRequestId}/decline", null)).StatusCode);

        var after = await caio.GetFromJsonAsync<RelationshipDto>($"/api/users/{anaUser.Username}/relationship", ApiJson.Options);
        Assert.Equal(FriendshipState.None, after!.Friendship);
    }
}

/// <summary>Limite anti-spam baixo só para testar o bloqueio.</summary>
public sealed class SocialRateLimitFactory : ApiFactory
{
    protected override int SocialPermitPerMinute => 3;
}

public sealed class SocialRateLimitTests(SocialRateLimitFactory factory) : IClassFixture<SocialRateLimitFactory>
{
    [Fact]
    public async Task Excesso_de_curtidas_por_minuto_e_bloqueado()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        var client = factory.CreateClient().Authenticated(user.AccessToken);
        var any = Guid.NewGuid();

        var statuses = new List<HttpStatusCode>();
        for (var i = 0; i < 4; i++) statuses.Add((await client.PutAsync($"/api/sessions/{any}/like", null)).StatusCode);

        Assert.Equal(HttpStatusCode.TooManyRequests, statuses[^1]);
    }
}
