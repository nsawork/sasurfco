using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Users;

/// <summary>
/// Token de renovação do login. Só o hash (SHA-256) é salvo: quem ler o banco não consegue usar o token.
/// A cada renovação o token é trocado (rotação). Todos os tokens de um mesmo login compartilham a FamilyId:
/// se um token já trocado for reapresentado (sinal de roubo), a família inteira é revogada.
/// </summary>
public class RefreshToken : Entity
{
    public const int TokenHashLength = 64;

    public Guid UserId { get; private set; }
    public string TokenHash { get; private set; } = null!;
    public Guid FamilyId { get; private set; }
    public DateTime ExpiresAtUtc { get; private set; }
    public DateTime? RevokedAtUtc { get; private set; }
    public Guid? ReplacedByTokenId { get; private set; }

    private RefreshToken() { }

    public RefreshToken(Guid userId, string tokenHash, Guid familyId, DateTime expiresAtUtc)
    {
        UserId = userId;
        TokenHash = tokenHash;
        FamilyId = familyId;
        ExpiresAtUtc = expiresAtUtc;
    }

    public bool IsActive(DateTime nowUtc) => RevokedAtUtc is null && ExpiresAtUtc > nowUtc;

    public void Revoke(DateTime nowUtc, Guid? replacedByTokenId = null)
    {
        RevokedAtUtc ??= nowUtc;
        ReplacedByTokenId ??= replacedByTokenId;
    }
}
