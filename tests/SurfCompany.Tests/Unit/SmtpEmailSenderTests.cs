using MimeKit;
using SurfCompany.Infrastructure.Email;

namespace SurfCompany.Tests.Unit;

public sealed class SmtpEmailSenderTests
{
    private static readonly SmtpOptions Gmail = new() { Host = "smtp.gmail.com", User = "sasurfco.app@gmail.com", Password = "x" };

    [Fact]
    public void E_mail_de_redefinicao_vai_para_a_pessoa_com_o_link_e_em_portugues()
    {
        const string link = "https://sasurfco.vercel.app/redefinir-senha?email=ana%40exemplo.com&token=abc%2B1";
        var message = SmtpEmailSender.BuildPasswordReset(Gmail, "ana@exemplo.com", link);

        Assert.Equal("ana@exemplo.com", ((MailboxAddress)message.To.Single()).Address);
        // Sem remetente próprio configurado, sai pelo endereço da conta (o Gmail exige isso).
        Assert.Equal("sasurfco.app@gmail.com", ((MailboxAddress)message.From.Single()).Address);
        Assert.Equal("Sá Surf Waves", message.From.Single().Name);
        Assert.Equal("Redefinir sua senha no Sá Surf Waves", message.Subject);
        Assert.Contains(link, message.TextBody);
        Assert.Contains("ignorar este e-mail", message.TextBody);
        // No HTML o link vai escapado (& vira &amp;), então nada no endereço quebra a página.
        Assert.Contains(link.Replace("&", "&amp;"), message.HtmlBody);
    }

    [Theory]
    [InlineData("", "u", "p", false)]
    [InlineData("smtp.gmail.com", "", "p", false)]
    [InlineData("smtp.gmail.com", "u", "", false)]
    [InlineData("smtp.gmail.com", "u", "p", true)]
    public void So_envia_de_verdade_com_servidor_usuario_e_senha(string host, string user, string password, bool configured)
    {
        Assert.Equal(configured, new SmtpOptions { Host = host, User = user, Password = password }.IsConfigured);
    }
}
