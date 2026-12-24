using System.Globalization;
using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Sessions;
using SurfCompany.Application.Social;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Tests.Integration;

public sealed class SessionsEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    // Só os primeiros bytes importam para o validador (assinatura de um JPG).
    private static readonly byte[] FakeJpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 1, 2, 3];

    private DateTime Now => factory.Clock.GetUtcNow().UtcDateTime;

    private static MultipartFormDataContent Form(string spot, DateTime startedUtc, string? caption = "Sessão clássica!",
        string visibility = "Public", int photos = 1, byte[]? photoBytes = null, int? duration = 90, string? waveHeight = "1.5")
    {
        var form = new MultipartFormDataContent
        {
            { new StringContent(spot), "spotSlug" },
            { new StringContent(startedUtc.ToString("o", CultureInfo.InvariantCulture)), "startedAtUtc" },
            { new StringContent(visibility), "visibility" },
        };
        if (waveHeight is not null) form.Add(new StringContent(waveHeight), "waveHeightM"); // número com ponto, como o front manda
        if (caption is not null) form.Add(new StringContent(caption), "caption");
        if (duration is not null) form.Add(new StringContent(duration.Value.ToString(CultureInfo.InvariantCulture)), "durationMinutes");
        for (var i = 0; i < photos; i++)
        {
            var file = new ByteArrayContent(photoBytes ?? FakeJpeg);
            file.Headers.ContentType = new MediaTypeHeaderValue("image/jpeg");
            form.Add(file, "photos", $"foto{i}.jpg");
        }
        return form;
    }

    private async Task<(HttpClient Client, TestUser User)> LoggedInAsync()
    {
        var user = await factory.CreateClient().RegisterUserAsync();
        return (factory.CreateClient().Authenticated(user.AccessToken), user);
    }

    private async Task<SessionDto> CreateAsync(HttpClient client, string visibility = "Public", int photos = 1, string spot = "maresias")
    {
        var response = await client.PostAsync("/api/sessions", Form(spot, Now.AddHours(-2), visibility: visibility, photos: photos));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options))!;
    }

    [Fact]
    public async Task Criar_sessao_exige_login()
    {
        var response = await factory.CreateClient().PostAsync("/api/sessions", Form("maresias", Now.AddHours(-1)));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Cria_sessao_com_foto_autor_pico_e_condicoes_da_previsao()
    {
        var (client, user) = await LoggedInAsync();
        // Busca a previsão antes: é dela que a sessão copia as condições daquela hora.
        Assert.Equal(HttpStatusCode.OK, (await client.GetAsync("/api/spots/maresias/forecast?days=1")).StatusCode);

        var started = Now.AddMinutes(-30);
        var response = await client.PostAsync("/api/sessions", Form("maresias", started, photos: 2));
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var session = (await response.Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options))!;

        Assert.Equal(user.Username, session.Author.Username);
        Assert.Equal("maresias", session.Spot.Slug);
        Assert.Equal("Sessão clássica!", session.Caption);
        Assert.Equal(1.5, session.WaveHeightM);
        Assert.Equal(2, session.PhotoUrls.Count);
        Assert.All(session.PhotoUrls, url => Assert.Contains("surfcompany/sessions", url));
        Assert.NotNull(session.Conditions);
        Assert.NotNull(session.Conditions!.WaveHeightM);
        Assert.True(session.IsMine);
        Assert.Equal(0, session.LikeCount);
        Assert.Null(session.ScoreAverage);
    }

    [Fact]
    public async Task Legenda_com_acentos_e_emoji_chega_certa_como_o_navegador_envia()
    {
        var (client, _) = await LoggedInAsync();
        var form = Form("maresias", Now.AddHours(-1), caption: null, photos: 0);
        // O navegador manda os campos de texto do formulário em UTF-8, mas SEM dizer "charset" no cabeçalho.
        var caption = new ByteArrayContent(System.Text.Encoding.UTF8.GetBytes("Série clássica, ação e tubo 🤙"));
        form.Add(caption, "caption");

        var session = await (await client.PostAsync("/api/sessions", form)).Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options);
        Assert.Equal("Série clássica, ação e tubo 🤙", session!.Caption);
    }

    [Fact]
    public async Task Horario_da_sessao_volta_em_utc_igual_ao_enviado()
    {
        var (client, _) = await LoggedInAsync();
        var sent = Now.AddHours(-5);
        sent = new DateTime(sent.Year, sent.Month, sent.Day, sent.Hour, sent.Minute, 0, DateTimeKind.Utc);

        var response = await client.PostAsync("/api/sessions", Form("maresias", sent, photos: 0));
        var json = await response.Content.ReadAsStringAsync();

        // Antes o .NET convertia o "...Z" para o fuso do servidor e gravava 3 h a menos, sem o "Z" na volta.
        Assert.Contains($"\"startedAtUtc\":\"{sent:yyyy-MM-ddTHH:mm:ss}Z\"", json);
        Assert.Matches("\"createdAtUtc\":\"[^\"]+Z\"", json);
    }

    [Fact]
    public async Task Dia_do_mar_traz_as_horas_do_dia_da_sessao_no_horario_de_brasilia()
    {
        var (owner, _) = await LoggedInAsync();
        var (other, _) = await LoggedInAsync();
        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync("/api/spots/maresias/forecast?days=1")).StatusCode);
        var session = await CreateAsync(owner, photos: 0);

        var day = await owner.GetFromJsonAsync<SpotForecastDto>($"/api/sessions/{session.Id}/sea-day", ApiJson.Options);
        Assert.NotEmpty(day!.Hours);
        // Começa à meia-noite de Brasília (03:00 UTC) do dia em que a sessão começou, e inclui a hora da sessão.
        var localDay = (session.StartedAtUtc.AddHours(-3)).Date;
        Assert.All(day.Hours, h => Assert.Equal(localDay, h.TimeUtc.AddHours(-3).Date));
        Assert.Contains(day.Hours, h => h.TimeUtc == new DateTime(session.StartedAtUtc.Year, session.StartedAtUtc.Month, session.StartedAtUtc.Day, session.StartedAtUtc.Hour, 0, 0));

        // Sessão privada: quem não é dono não vê nem o dia do mar.
        var hidden = await CreateAsync(owner, visibility: "Private", photos: 0);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/sessions/{hidden.Id}/sea-day")).StatusCode);
    }

    [Theory]
    [InlineData("50", "O valor deve ficar entre 0 e 30.")]
    [InlineData("NaN", "O valor deve ficar entre 0 e 30.")]
    [InlineData("abc", "Valor inválido.")]
    public async Task Altura_invalida_responde_em_portugues(string height, string message)
    {
        var (client, _) = await LoggedInAsync();
        var response = await client.PostAsync("/api/sessions", Form("maresias", Now.AddHours(-1), photos: 0, waveHeight: height));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        // Erro de validação: a mensagem vem na lista de erros por campo (é dela que o front lê).
        var problem = await response.Content.ReadFromJsonAsync<Microsoft.AspNetCore.Mvc.ValidationProblemDetails>();
        Assert.Equal(message, Assert.Single(problem!.Errors.Values.SelectMany(v => v)));
    }

    [Fact]
    public async Task Foto_que_nao_e_imagem_e_recusada_sem_enviar_nada()
    {
        var (client, _) = await LoggedInAsync();
        var response = await client.PostAsync("/api/sessions", Form("maresias", Now.AddHours(-1), photoBytes: "não sou uma foto"u8.ToArray()));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Mais_de_cinco_fotos_e_recusado()
    {
        var (client, _) = await LoggedInAsync();
        var response = await client.PostAsync("/api/sessions", Form("maresias", Now.AddHours(-1), photos: 6));
        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Sessao_no_futuro_ou_pico_inexistente_sao_recusados()
    {
        var (client, _) = await LoggedInAsync();
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsync("/api/sessions", Form("maresias", Now.AddHours(3)))).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await client.PostAsync("/api/sessions", Form("praia-que-nao-existe", Now.AddHours(-1)))).StatusCode);
    }

    [Fact]
    public async Task Sessao_privada_so_o_dono_ve()
    {
        var (owner, ownerUser) = await LoggedInAsync();
        var (other, _) = await LoggedInAsync();
        var session = await CreateAsync(owner, visibility: "Private", photos: 0);

        Assert.Equal(HttpStatusCode.OK, (await owner.GetAsync($"/api/sessions/{session.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await other.GetAsync($"/api/sessions/{session.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await factory.CreateClient().GetAsync($"/api/sessions/{session.Id}")).StatusCode);

        var othersView = await other.GetFromJsonAsync<SessionPage>($"/api/profiles/{ownerUser.Username}/sessions", ApiJson.Options);
        Assert.Empty(othersView!.Items);
        var ownView = await owner.GetFromJsonAsync<SessionPage>($"/api/profiles/{ownerUser.Username}/sessions", ApiJson.Options);
        Assert.Single(ownView!.Items);
    }

    [Fact]
    public async Task So_o_dono_edita_e_exclui_e_as_fotos_saem_do_armazenamento()
    {
        var (owner, _) = await LoggedInAsync();
        var (other, _) = await LoggedInAsync();
        var session = await CreateAsync(owner, photos: 2);
        var update = new UpdateSessionRequest(Now.AddHours(-3), 60, 2.0, "Editada", SessionVisibility.Public);

        Assert.Equal(HttpStatusCode.Forbidden, (await other.PutAsJsonAsync($"/api/sessions/{session.Id}", update)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await other.DeleteAsync($"/api/sessions/{session.Id}")).StatusCode);

        var edited = await (await owner.PutAsJsonAsync($"/api/sessions/{session.Id}", update)).Content.ReadFromJsonAsync<SessionDto>(ApiJson.Options);
        Assert.Equal("Editada", edited!.Caption);
        Assert.Equal(2.0, edited.WaveHeightM);
        Assert.NotNull(edited.UpdatedAtUtc);

        var storageIds = session.PhotoUrls.Select(u => u["https://imagens.teste/".Length..^".jpg".Length]).ToList();
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync($"/api/sessions/{session.Id}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await owner.GetAsync($"/api/sessions/{session.Id}")).StatusCode);
        Assert.All(storageIds, id => Assert.Contains(id, factory.Images.Deleted));
    }

    [Fact]
    public async Task Perfil_pagina_as_sessoes_das_mais_novas_para_as_mais_antigas()
    {
        var (client, user) = await LoggedInAsync();
        var created = new List<Guid>();
        for (var i = 0; i < 3; i++) created.Add((await CreateAsync(client, photos: 0)).Id);

        var first = await client.GetFromJsonAsync<SessionPage>($"/api/profiles/{user.Username}/sessions?pageSize=2", ApiJson.Options);
        Assert.Equal([created[2], created[1]], first!.Items.Select(s => s.Id));
        Assert.NotNull(first.NextCursor);

        var second = await client.GetFromJsonAsync<SessionPage>(
            $"/api/profiles/{user.Username}/sessions?pageSize=2&cursor={first.NextCursor}", ApiJson.Options);
        Assert.Equal([created[0]], second!.Items.Select(s => s.Id));
        Assert.Null(second.NextCursor);
    }

    [Fact]
    public async Task Numeros_do_perfil_contam_sessoes_e_praias_visitadas()
    {
        var (client, user) = await LoggedInAsync();
        await CreateAsync(client, photos: 0, spot: "maresias");
        await CreateAsync(client, photos: 0, spot: "maresias");
        await CreateAsync(client, photos: 0, spot: "joaquina");

        var stats = await client.GetFromJsonAsync<UserStatsDto>($"/api/profiles/{user.Username}/stats", ApiJson.Options);
        Assert.Equal(3, stats!.Sessions);
        Assert.Equal(2, stats.SpotsVisited);
        Assert.Equal(0, stats.Followers);
    }

    [Fact]
    public async Task Resumo_conta_sessoes_horas_praias_e_notas()
    {
        var (owner, user) = await LoggedInAsync();
        var (judge, _) = await LoggedInAsync();
        var first = await CreateAsync(owner);
        await CreateAsync(owner);
        await CreateAsync(owner, spot: "itauna");
        Assert.Equal(HttpStatusCode.OK, (await judge.PutAsJsonAsync($"/api/sessions/{first.Id}/score", new ScoreRequest(8.5m))).StatusCode);

        var year = SurfSummaryCalculator.LocalDate(Now.AddHours(-2)).Year;
        var summary = await owner.GetFromJsonAsync<SurfSummaryDto>($"/api/profiles/{user.Username}/summary?year={year}", ApiJson.Options);

        Assert.Equal(3, summary!.Sessions);
        Assert.Equal(4.5, summary.Hours); // 3 x 90 min
        Assert.Equal(2, summary.Spots);
        Assert.Equal(8.5m, summary.ScoreAverage);
        Assert.Equal("maresias", summary.TopSpots[0].Slug);
        Assert.Equal(first.Id, summary.Records.BestScore!.SessionId);
        Assert.Equal(12, summary.Months.Count);
        Assert.Equal([year], summary.Years);

        // Outro ano: vazio, mas o seletor continua mostrando os anos com sessão.
        var other = await owner.GetFromJsonAsync<SurfSummaryDto>($"/api/profiles/{user.Username}/summary?year={year - 1}", ApiJson.Options);
        Assert.Equal(0, other!.Sessions);
        Assert.Empty(other.TopSpots);
        Assert.Equal([year], other.Years);
    }

    [Fact]
    public async Task Resumo_do_mes_e_sessoes_do_periodo()
    {
        var (owner, user) = await LoggedInAsync();
        var now = Now.AddHours(-2);
        var older = now.AddDays(-40);
        Assert.Equal(HttpStatusCode.Created, (await owner.PostAsync("/api/sessions", Form("maresias", now))).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await owner.PostAsync("/api/sessions", Form("itauna", older))).StatusCode);

        // Mês da sessão mais nova (horário de Brasília): só ela entra.
        var local = SurfSummaryCalculator.LocalDate(now);
        var month = await owner.GetFromJsonAsync<SurfSummaryDto>($"/api/profiles/{user.Username}/summary?year={local.Year}&month={local.Month}", ApiJson.Options);
        Assert.Equal(1, month!.Sessions);
        Assert.Equal("maresias", month.TopSpots.Single().Slug);

        // Sessões de um intervalo (as da fileira do resumo).
        var from = Uri.EscapeDataString(now.AddDays(-1).ToString("o", CultureInfo.InvariantCulture));
        var to = Uri.EscapeDataString(now.AddDays(1).ToString("o", CultureInfo.InvariantCulture));
        var page = await owner.GetFromJsonAsync<SessionPage>($"/api/profiles/{user.Username}/sessions?pageSize=30&fromUtc={from}&toUtc={to}", ApiJson.Options);
        Assert.Equal("maresias", Assert.Single(page!.Items).Spot.Slug);
    }

    [Fact]
    public async Task Resumo_visto_por_outra_pessoa_nao_inclui_sessao_privada()
    {
        var (owner, user) = await LoggedInAsync();
        await CreateAsync(owner);
        await CreateAsync(owner, visibility: "Private");

        var mine = await owner.GetFromJsonAsync<SurfSummaryDto>($"/api/profiles/{user.Username}/summary", ApiJson.Options);
        var theirs = await factory.CreateClient().GetFromJsonAsync<SurfSummaryDto>($"/api/profiles/{user.Username}/summary", ApiJson.Options);

        Assert.Equal(2, mine!.Sessions);
        Assert.Equal(1, theirs!.Sessions);
        Assert.Null(theirs.NextGoodDay); // a dica é só para o próprio surfista
    }

    [Fact]
    public async Task Resumo_de_perfil_inexistente_e_404()
    {
        var response = await factory.CreateClient().GetAsync("/api/profiles/ninguem-aqui-123/summary");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }
}
