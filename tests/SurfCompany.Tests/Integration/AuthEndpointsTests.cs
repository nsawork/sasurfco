using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Auth;

namespace SurfCompany.Tests.Integration;

public sealed class AuthEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Cadastro_retorna_access_token_e_refresh_em_cookie_protegido()
    {
        var client = factory.CreateClient();
        var request = new RegisterRequest($"nova{Guid.NewGuid():N}@teste.dev", AuthTestHelpers.DefaultPassword, $"nova_{Guid.NewGuid():N}"[..20], "Nova Surfista");

        var response = await client.PostAsJsonAsync("/api/auth/register", request);

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<AuthResponse>();
        Assert.False(string.IsNullOrWhiteSpace(body!.AccessToken));
        Assert.Equal(request.Username, body.User.Username);

        var cookie = AuthTestHelpers.GetSetCookieHeader(response)!.ToLowerInvariant();
        Assert.Contains("httponly", cookie);
        Assert.Contains("secure", cookie);
        Assert.Contains("samesite=strict", cookie);
        Assert.Contains("path=/api/auth", cookie);
        // O refresh token não aparece no corpo da resposta.
        Assert.DoesNotContain(AuthTestHelpers.GetRefreshCookie(response)!, await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Cadastro_com_email_repetido_retorna_409()
    {
        var client = factory.CreateClient();
        var existing = await client.RegisterUserAsync();

        var response = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest(existing.Email, AuthTestHelpers.DefaultPassword, $"outro_{Guid.NewGuid():N}"[..20], "Outro"));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Cadastro_com_username_repetido_retorna_409()
    {
        var client = factory.CreateClient();
        var existing = await client.RegisterUserAsync();

        var response = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest($"outro{Guid.NewGuid():N}@teste.dev", AuthTestHelpers.DefaultPassword, existing.Username.ToUpperInvariant(), "Outro"));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Theory]
    [InlineData("curta1")]          // menos de 8 caracteres
    [InlineData("semnumeroaqui")]   // sem número
    public async Task Cadastro_com_senha_fraca_retorna_400(string password)
    {
        var client = factory.CreateClient();
        var response = await client.PostAsJsonAsync("/api/auth/register",
            new RegisterRequest($"fraca{Guid.NewGuid():N}@teste.dev", password, $"fraca_{Guid.NewGuid():N}"[..20], "Fraca"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Login_errado_tem_a_mesma_mensagem_para_email_inexistente_e_senha_errada()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var wrongPassword = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(user.Email, "SenhaErrada99"));
        var unknownEmail = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest("ninguem@teste.dev", "SenhaErrada99"));

        Assert.Equal(HttpStatusCode.Unauthorized, wrongPassword.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, unknownEmail.StatusCode);
        var a = await wrongPassword.Content.ReadFromJsonAsync<ProblemDetails>();
        var b = await unknownEmail.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Equal(a!.Detail, b!.Detail);
    }

    [Fact]
    public async Task Login_correto_retorna_token()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var response = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(user.Email, user.Password));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.NotNull(AuthTestHelpers.GetRefreshCookie(response));
    }

    [Fact]
    public async Task Conta_fica_bloqueada_apos_5_senhas_erradas()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        for (var i = 0; i < 5; i++)
            await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(user.Email, "SenhaErrada99"));

        // Mesmo com a senha certa, continua bloqueada.
        var response = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(user.Email, user.Password));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<ProblemDetails>();
        Assert.Contains("tentativas", problem!.Detail);
    }

    [Fact]
    public async Task Refresh_troca_o_token_e_o_antigo_deixa_de_valer()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var first = await client.PostWithRefreshCookieAsync("/api/auth/refresh", user.RefreshToken);
        Assert.Equal(HttpStatusCode.OK, first.StatusCode);
        var newToken = AuthTestHelpers.GetRefreshCookie(first);
        Assert.NotNull(newToken);
        Assert.NotEqual(user.RefreshToken, newToken);

        var reused = await client.PostWithRefreshCookieAsync("/api/auth/refresh", user.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, reused.StatusCode);

        var withNew = await client.PostWithRefreshCookieAsync("/api/auth/refresh", newToken!);
        Assert.Equal(HttpStatusCode.OK, withNew.StatusCode);
    }

    [Fact]
    public async Task Reuso_de_token_antigo_depois_da_carencia_derruba_a_sessao_inteira()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();
        var rotated = AuthTestHelpers.GetRefreshCookie(await client.PostWithRefreshCookieAsync("/api/auth/refresh", user.RefreshToken))!;

        try
        {
            factory.Clock.Offset = TimeSpan.FromMinutes(2);

            // Alguém reapresenta o token velho (possível roubo)...
            var stolen = await client.PostWithRefreshCookieAsync("/api/auth/refresh", user.RefreshToken);
            Assert.Equal(HttpStatusCode.Unauthorized, stolen.StatusCode);

            // ...e o token atual, que era válido, também é revogado.
            var legit = await client.PostWithRefreshCookieAsync("/api/auth/refresh", rotated);
            Assert.Equal(HttpStatusCode.Unauthorized, legit.StatusCode);
        }
        finally
        {
            factory.Clock.Offset = TimeSpan.Zero;
        }
    }

    [Fact]
    public async Task Logout_revoga_o_refresh_token()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var logout = await client.PostWithRefreshCookieAsync("/api/auth/logout", user.RefreshToken);
        Assert.Equal(HttpStatusCode.NoContent, logout.StatusCode);

        var refresh = await client.PostWithRefreshCookieAsync("/api/auth/refresh", user.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, refresh.StatusCode);
    }

    [Fact]
    public async Task Me_exige_token_valido()
    {
        var anonymous = await factory.CreateClient().GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, anonymous.StatusCode);

        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();
        var me = await client.Authenticated(user.AccessToken).GetFromJsonAsync<CurrentUserDto>("/api/auth/me");
        Assert.Equal(user.Email, me!.Email);
    }

    [Fact]
    public async Task Token_adulterado_e_recusado()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        // Troca o último caractere da assinatura.
        var last = user.AccessToken[^1];
        var tampered = user.AccessToken[..^1] + (last == 'A' ? 'B' : 'A');

        var response = await factory.CreateClient().Authenticated(tampered).GetAsync("/api/auth/me");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
