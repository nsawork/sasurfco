using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Notifications;

/// <summary>
/// Um celular (ou navegador) que aceitou receber os alertas do mar como notificação. O navegador entrega um endereço
/// único (Endpoint) e duas chaves (P256dh e Auth) que servem para cifrar a mensagem: só aquele aparelho consegue ler.
/// </summary>
public class PushDevice : Entity
{
    public Guid UserId { get; private set; }
    public string Endpoint { get; private set; } = "";
    public string P256dh { get; private set; } = "";
    public string Auth { get; private set; } = "";

    private PushDevice() { }

    public PushDevice(Guid userId, string endpoint, string p256dh, string auth, DateTime nowUtc)
    {
        if (!Uri.TryCreate(endpoint, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps)
            throw new DomainException("Endereço de notificação inválido.");
        if (string.IsNullOrWhiteSpace(p256dh) || string.IsNullOrWhiteSpace(auth))
            throw new DomainException("Chaves de notificação faltando.");
        UserId = userId;
        Endpoint = endpoint;
        P256dh = p256dh;
        Auth = auth;
        CreatedAtUtc = nowUtc;
    }

    /// <summary>O mesmo aparelho ativou de novo (talvez com outra conta ou chaves novas): passa a ser desta pessoa.</summary>
    public void Renew(Guid userId, string p256dh, string auth, DateTime nowUtc)
    {
        UserId = userId;
        P256dh = p256dh;
        Auth = auth;
        CreatedAtUtc = nowUtc;
    }
}
