using System.Net.Http.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.Infrastructure.Email;

/// <summary>
/// Configuração do EmailJS (seção "EmailJs"). Usado em produção porque o Render grátis bloqueia SMTP
/// (portas 25, 465 e 587); o EmailJS envia pelo Gmail do app usando HTTPS. As chaves vêm de variáveis de
/// ambiente (EmailJs__PublicKey, EmailJs__PrivateKey...), nunca do repositório.
/// </summary>
public sealed class EmailJsOptions
{
    public const string SectionName = "EmailJs";

    public string ServiceId { get; set; } = "";
    public string TemplateId { get; set; } = "";
    public string PublicKey { get; set; } = "";
    /// <summary>Chave privada ("Private Key"): obrigatória para chamar o EmailJS de fora do navegador.</summary>
    public string PrivateKey { get; set; } = "";

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(ServiceId) && !string.IsNullOrWhiteSpace(TemplateId)
        && !string.IsNullOrWhiteSpace(PublicKey) && !string.IsNullOrWhiteSpace(PrivateKey);
}

/// <summary>
/// Envia o e-mail de "esqueci a senha" pela API REST do EmailJS. O texto do e-mail fica no modelo (template) do
/// EmailJS, que recebe o destinatário (to_email) e o link (reset_link). O link nunca vai para o log.
/// </summary>
public sealed class EmailJsEmailSender(HttpClient http, IOptions<EmailJsOptions> options, ILogger<EmailJsEmailSender> logger)
    : IEmailSender
{
    public const string SendPath = "api/v1.0/email/send";

    public async Task SendPasswordResetAsync(string email, string resetLink, CancellationToken cancellationToken)
    {
        try
        {
            using var response = await http.PostAsJsonAsync(SendPath, BuildRequest(options.Value, email, resetLink), cancellationToken);
            if (response.IsSuccessStatusCode)
                logger.LogInformation("E-mail de redefinição de senha enviado");
            else
                logger.LogError("EmailJS recusou o e-mail de redefinição de senha: {Status} {Body}",
                    (int)response.StatusCode, await response.Content.ReadAsStringAsync(cancellationToken));
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            // Igual ao SMTP: não estoura para quem pediu (não revela quem tem conta); a falha fica no log.
            logger.LogError(ex, "Falha ao enviar o e-mail de redefinição de senha");
        }
    }

    /// <summary>Monta o pedido para o EmailJS (separado do envio para dar para testar sem rede).</summary>
    public static EmailJsRequest BuildRequest(EmailJsOptions emailJs, string to, string resetLink) =>
        new(emailJs.ServiceId, emailJs.TemplateId, emailJs.PublicKey, emailJs.PrivateKey,
            new Dictionary<string, string> { ["to_email"] = to, ["reset_link"] = resetLink });
}

public sealed record EmailJsRequest(
    [property: JsonPropertyName("service_id")] string ServiceId,
    [property: JsonPropertyName("template_id")] string TemplateId,
    [property: JsonPropertyName("user_id")] string UserId,
    [property: JsonPropertyName("accessToken")] string AccessToken,
    [property: JsonPropertyName("template_params")] IReadOnlyDictionary<string, string> TemplateParams);
