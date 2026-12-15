using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SurfCompany.Application.Profiles;

namespace SurfCompany.Tests.Integration;

public sealed class ProfileEndpointsTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    private static readonly byte[] FakeJpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0x00, 0x10, 0x4A, 0x46, 0x49, 0x46, 0x00, 0x01];

    [Fact]
    public async Task Perfil_publico_nao_expoe_email()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var response = await factory.CreateClient().GetAsync($"/api/profiles/{user.Username}");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var json = await response.Content.ReadAsStringAsync();
        Assert.DoesNotContain(user.Email, json);
        Assert.DoesNotContain("email", json, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public async Task Perfil_inexistente_retorna_404()
    {
        var response = await factory.CreateClient().GetAsync("/api/profiles/ninguem_aqui");
        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
    }

    [Fact]
    public async Task Editar_perfil_sem_login_retorna_401()
    {
        var response = await factory.CreateClient().PutAsJsonAsync("/api/me/profile",
            new UpdateProfileRequest("invasor", "Invasor", "bio"));
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task Usuario_edita_o_proprio_perfil_e_nao_afeta_os_outros()
    {
        var client = factory.CreateClient();
        var ana = await client.RegisterUserAsync();
        var bia = await factory.CreateClient().RegisterUserAsync();

        var response = await client.Authenticated(ana.AccessToken).PutAsJsonAsync("/api/me/profile",
            new UpdateProfileRequest(ana.Username, "Ana das Ondas", "Surfo em Maresias desde 2015."));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var anaProfile = await factory.CreateClient().GetFromJsonAsync<ProfileDto>($"/api/profiles/{ana.Username}");
        var biaProfile = await factory.CreateClient().GetFromJsonAsync<ProfileDto>($"/api/profiles/{bia.Username}");
        Assert.Equal("Ana das Ondas", anaProfile!.DisplayName);
        Assert.Equal("Surfo em Maresias desde 2015.", anaProfile.Bio);
        Assert.NotEqual("Ana das Ondas", biaProfile!.DisplayName);
        Assert.Null(biaProfile.Bio);
    }

    [Fact]
    public async Task Trocar_para_username_de_outra_pessoa_retorna_409()
    {
        var client = factory.CreateClient();
        var ana = await client.RegisterUserAsync();
        var bia = await factory.CreateClient().RegisterUserAsync();

        var response = await client.Authenticated(ana.AccessToken).PutAsJsonAsync("/api/me/profile",
            new UpdateProfileRequest(bia.Username, "Ana", null));

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
    }

    [Fact]
    public async Task Bio_maior_que_o_limite_retorna_400()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        var response = await client.Authenticated(user.AccessToken).PutAsJsonAsync("/api/me/profile",
            new UpdateProfileRequest(user.Username, "Nome", new string('a', 301)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Avatar_com_arquivo_que_nao_e_imagem_retorna_400()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();

        // Texto disfarçado de JPG: extensão e Content-Type mentem, o conteúdo não.
        var response = await client.Authenticated(user.AccessToken)
            .PutAsync("/api/me/avatar", Multipart("<script>alert(1)</script>"u8.ToArray(), "foto.jpg", "image/jpeg"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Avatar_valido_atualiza_a_foto_e_apaga_a_anterior()
    {
        var client = factory.CreateClient().Authenticated((await factory.CreateClient().RegisterUserAsync()).AccessToken);

        var first = await (await client.PutAsync("/api/me/avatar", Multipart(FakeJpeg, "a.jpg", "image/jpeg")))
            .Content.ReadFromJsonAsync<ProfileDto>();
        var second = await client.PutAsync("/api/me/avatar", Multipart(FakeJpeg, "b.jpg", "image/jpeg"));

        Assert.Equal(HttpStatusCode.OK, second.StatusCode);
        var profile = await second.Content.ReadFromJsonAsync<ProfileDto>();
        Assert.StartsWith("https://imagens.teste/", profile!.AvatarUrl);
        Assert.NotEqual(first!.AvatarUrl, profile.AvatarUrl);
        Assert.Contains(factory.Images.Deleted, id => first.AvatarUrl!.Contains(id));
    }

    [Fact]
    public async Task Avatar_sem_armazenamento_configurado_retorna_503()
    {
        var client = factory.CreateClient();
        var user = await client.RegisterUserAsync();
        factory.Images.IsConfigured = false;
        try
        {
            var response = await client.Authenticated(user.AccessToken)
                .PutAsync("/api/me/avatar", Multipart(FakeJpeg, "a.jpg", "image/jpeg"));
            Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        }
        finally
        {
            factory.Images.IsConfigured = true;
        }
    }

    private static MultipartFormDataContent Multipart(byte[] bytes, string fileName, string contentType)
    {
        var file = new ByteArrayContent(bytes);
        file.Headers.ContentType = new MediaTypeHeaderValue(contentType);
        return new MultipartFormDataContent { { file, "file", fileName } };
    }
}
