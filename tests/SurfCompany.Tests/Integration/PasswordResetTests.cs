using System.Net;
using System.Net.Http.Json;
using System.Web;
using SurfCompany.Application.Auth;

namespace SurfCompany.Tests.Integration;

public sealed class PasswordResetTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Fluxo_completo_de_redefinicao_de_senha()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var forgot = await client.PostAsJsonAsync("/api/auth/forgot-password", new ForgotPasswordRequest(user.Email));
        Assert.Equal(HttpStatusCode.Accepted, forgot.StatusCode);

        var link = new Uri(factory.Emails.ResetLinksByEmail[user.Email]);
        var query = HttpUtility.ParseQueryString(link.Query);
        const string newPassword = "MaréAlta2027";

        var reset = await client.PostAsJsonAsync("/api/auth/reset-password",
            new ResetPasswordRequest(query["email"]!, query["token"]!, newPassword));
        Assert.Equal(HttpStatusCode.NoContent, reset.StatusCode);

        var oldLogin = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(user.Email, user.Password));
        var newLogin = await client.PostAsJsonAsync("/api/auth/login", new LoginRequest(user.Email, newPassword));
        Assert.Equal(HttpStatusCode.Unauthorized, oldLogin.StatusCode);
        Assert.Equal(HttpStatusCode.OK, newLogin.StatusCode);

        // Os logins abertos antes da troca de senha foram encerrados.
        var oldSession = await client.PostWithRefreshCookieAsync("/api/auth/refresh", user.RefreshToken);
        Assert.Equal(HttpStatusCode.Unauthorized, oldSession.StatusCode);
    }

    [Fact]
    public async Task Esqueci_a_senha_com_email_inexistente_responde_igual_e_nao_envia_nada()
    {
        var client = factory.CreateClient();
        const string email = "nao-existe@teste.dev";

        var response = await client.PostAsJsonAsync("/api/auth/forgot-password", new ForgotPasswordRequest(email));

        Assert.Equal(HttpStatusCode.Accepted, response.StatusCode);
        Assert.False(factory.Emails.ResetLinksByEmail.ContainsKey(email));
    }

    [Fact]
    public async Task Token_de_redefinicao_invalido_retorna_400()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var response = await client.PostAsJsonAsync("/api/auth/reset-password",
            new ResetPasswordRequest(user.Email, "token-inventado", "OutraSenha123"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }
}
