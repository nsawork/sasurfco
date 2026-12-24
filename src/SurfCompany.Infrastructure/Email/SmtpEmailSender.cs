using System.Net;
using MailKit;
using MailKit.Net.Smtp;
using MailKit.Security;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using MimeKit;
using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.Infrastructure.Email;

/// <summary>
/// Configuração do envio de e-mail (seção "Smtp"). Em produção: Gmail do app com "senha de app".
/// Usuário e senha vêm de variáveis de ambiente (Smtp__User, Smtp__Password), nunca do repositório.
/// </summary>
public sealed class SmtpOptions
{
    public const string SectionName = "Smtp";

    public string Host { get; set; } = "";
    public int Port { get; set; } = 587;
    public string User { get; set; } = "";
    public string Password { get; set; } = "";

    /// <summary>Endereço que aparece como remetente (no Gmail, o próprio endereço da conta).</summary>
    public string FromAddress { get; set; } = "";
    public string FromName { get; set; } = "Sá Surf Waves";

    public bool IsConfigured => !string.IsNullOrWhiteSpace(Host) && !string.IsNullOrWhiteSpace(User) && !string.IsNullOrWhiteSpace(Password);
}

/// <summary>
/// Envia e-mail de verdade por SMTP (MailKit). Conexão com STARTTLS (criptografada) e login; a cada e-mail abre e
/// fecha a conexão (são poucos e-mails, só "esqueci a senha"). O link nunca vai para o log: ele dá acesso à conta.
/// </summary>
public sealed class SmtpEmailSender(IOptions<SmtpOptions> options, ILogger<SmtpEmailSender> logger) : IEmailSender
{
    public async Task SendPasswordResetAsync(string email, string resetLink, CancellationToken cancellationToken)
    {
        var smtp = options.Value;
        var message = BuildPasswordReset(smtp, email, resetLink);

        try
        {
            using var client = new SmtpClient();
            await client.ConnectAsync(smtp.Host, smtp.Port, SecureSocketOptions.StartTls, cancellationToken);
            await client.AuthenticateAsync(smtp.User, smtp.Password, cancellationToken);
            await client.SendAsync(new SendRequest(message), cancellationToken); // MailKit 5: o envio recebe um "pedido de envio"
            await client.DisconnectAsync(quit: true, cancellationToken);
            logger.LogInformation("E-mail de redefinição de senha enviado");
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            // Não estoura para quem pediu: o "esqueci a senha" responde igual exista ou não a conta, e um erro só
            // para contas existentes revelaria quem tem conta. A falha fica no log para corrigir.
            logger.LogError(ex, "Falha ao enviar o e-mail de redefinição de senha");
        }
    }

    /// <summary>Monta o e-mail (separado do envio para dar para testar sem servidor de e-mail).</summary>
    public static MimeMessage BuildPasswordReset(SmtpOptions smtp, string to, string resetLink)
    {
        var message = new MimeMessage();
        message.From.Add(new MailboxAddress(smtp.FromName, string.IsNullOrWhiteSpace(smtp.FromAddress) ? smtp.User : smtp.FromAddress));
        message.To.Add(MailboxAddress.Parse(to));
        message.Subject = "Redefinir sua senha no Sá Surf Waves";

        var link = WebUtility.HtmlEncode(resetLink);
        message.Body = new BodyBuilder
        {
            TextBody = $"""
                Olá!

                Recebemos um pedido para redefinir a senha da sua conta no Sá Surf Waves.
                Para criar uma senha nova, abra o link abaixo (ele vale por pouco tempo):

                {resetLink}

                Se não foi você, é só ignorar este e-mail: sua senha continua a mesma.
                """,
            HtmlBody = $"""
                <div style="font-family:Arial,sans-serif;max-width:480px;color:#04121f">
                  <h2 style="margin:0 0 12px">Redefinir sua senha</h2>
                  <p>Recebemos um pedido para redefinir a senha da sua conta no <b>Sá Surf Waves</b></p>
                  <p><a href="{link}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#0ea5e9;color:#fff;text-decoration:none;font-weight:bold">Criar senha nova</a></p>
                  <p style="color:#555;font-size:13px">O link vale por pouco tempo. Se não foi você, é só ignorar este e-mail: sua senha continua a mesma.</p>
                </div>
                """,
        }.ToMessageBody();
        return message;
    }
}
