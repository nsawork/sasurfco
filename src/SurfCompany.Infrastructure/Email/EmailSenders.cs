using Microsoft.Extensions.Logging;
using SurfCompany.Application.Common.Interfaces;

namespace SurfCompany.Infrastructure.Email;

/// <summary>
/// SÓ PARA DESENVOLVIMENTO: em vez de enviar e-mail, escreve o link de redefinição no log da API.
/// Registrado apenas no ambiente Development.
/// </summary>
public sealed class DevelopmentEmailSender(ILogger<DevelopmentEmailSender> logger) : IEmailSender
{
    public Task SendPasswordResetAsync(string email, string resetLink, CancellationToken cancellationToken)
    {
        logger.LogWarning("[DEV] E-mail não enviado (ambiente de desenvolvimento). Link de redefinição de senha: {ResetLink}", resetLink);
        return Task.CompletedTask;
    }
}

/// <summary>
/// Fora do desenvolvimento, enquanto nenhum provedor de e-mail for configurado (Fase 7):
/// não envia e não registra o link (ele daria acesso à conta).
/// </summary>
public sealed class UnconfiguredEmailSender(ILogger<UnconfiguredEmailSender> logger) : IEmailSender
{
    public Task SendPasswordResetAsync(string email, string resetLink, CancellationToken cancellationToken)
    {
        logger.LogError("Pedido de redefinição de senha ignorado: nenhum provedor de e-mail configurado.");
        return Task.CompletedTask;
    }
}
