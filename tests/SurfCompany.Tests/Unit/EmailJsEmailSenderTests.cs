using System.Net;
using System.Text.Json;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using SurfCompany.Infrastructure.Email;

namespace SurfCompany.Tests.Unit;

/// <summary>Testa o envio pelo EmailJS com respostas simuladas (sem internet).</summary>
public sealed class EmailJsEmailSenderTests
{
    private static readonly EmailJsOptions EmailJs = new()
    {
        ServiceId = "service_x", TemplateId = "template_y", PublicKey = "pub", PrivateKey = "priv",
    };

    private const string Link = "https://sasurfco.vercel.app/redefinir-senha?email=ana%40exemplo.com&token=abc%2B1";

    [Fact]
    public async Task Envia_para_a_API_do_EmailJS_com_destinatario_link_e_chaves()
    {
        HttpRequestMessage? sent = null;
        string? body = null;
        var sender = CreateSender(request =>
        {
            sent = request;
            body = request.Content!.ReadAsStringAsync().Result;
            return new HttpResponseMessage(HttpStatusCode.OK);
        });

        await sender.SendPasswordResetAsync("ana@exemplo.com", Link, CancellationToken.None);

        Assert.Equal(HttpMethod.Post, sent!.Method);
        Assert.Equal("https://api.emailjs.com/api/v1.0/email/send", sent.RequestUri!.ToString());
        var json = JsonDocument.Parse(body!).RootElement;
        Assert.Equal("service_x", json.GetProperty("service_id").GetString());
        Assert.Equal("template_y", json.GetProperty("template_id").GetString());
        Assert.Equal("pub", json.GetProperty("user_id").GetString());
        Assert.Equal("priv", json.GetProperty("accessToken").GetString());
        Assert.Equal("ana@exemplo.com", json.GetProperty("template_params").GetProperty("to_email").GetString());
        Assert.Equal(Link, json.GetProperty("template_params").GetProperty("reset_link").GetString());
    }

    [Fact]
    public async Task Recusa_do_EmailJS_nao_estoura_para_quem_pediu()
    {
        var sender = CreateSender(_ => new HttpResponseMessage(HttpStatusCode.BadRequest) { Content = new StringContent("bad") });

        await sender.SendPasswordResetAsync("ana@exemplo.com", Link, CancellationToken.None);
    }

    [Fact]
    public async Task Falha_de_rede_nao_estoura_para_quem_pediu()
    {
        var sender = CreateSender(_ => throw new HttpRequestException("sem rede"));

        await sender.SendPasswordResetAsync("ana@exemplo.com", Link, CancellationToken.None);
    }

    [Theory]
    [InlineData("", "t", "p", "k", false)]
    [InlineData("s", "", "p", "k", false)]
    [InlineData("s", "t", "", "k", false)]
    [InlineData("s", "t", "p", "", false)]
    [InlineData("s", "t", "p", "k", true)]
    public void So_envia_com_servico_modelo_e_as_duas_chaves(string service, string template, string publicKey, string privateKey, bool configured)
    {
        var options = new EmailJsOptions { ServiceId = service, TemplateId = template, PublicKey = publicKey, PrivateKey = privateKey };
        Assert.Equal(configured, options.IsConfigured);
    }

    private static EmailJsEmailSender CreateSender(Func<HttpRequestMessage, HttpResponseMessage> respond) =>
        new(new HttpClient(new StubHandler(respond)) { BaseAddress = new Uri("https://api.emailjs.com/") },
            Options.Create(EmailJs), NullLogger<EmailJsEmailSender>.Instance);

    private sealed class StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken) =>
            Task.FromResult(respond(request));
    }
}
