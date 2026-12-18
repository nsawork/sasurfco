using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Sessions;

/// <summary>Curtida: no máximo uma por pessoa em cada sessão (garantido por índice único no banco).</summary>
public class SessionLike : Entity
{
    public Guid SessionId { get; private set; }
    public Guid UserId { get; private set; }

    private SessionLike() { }

    public SessionLike(Guid sessionId, Guid userId)
    {
        SessionId = sessionId;
        UserId = userId;
    }
}

/// <summary>
/// Comentário numa sessão. Só o autor edita; o autor ou o dono da sessão apagam.
/// Resposta = comentário com ParentCommentId (um nível só: responder uma resposta vai para o mesmo comentário de cima).
/// </summary>
public class SessionComment : Entity
{
    public const int TextMaxLength = 1000;

    public Guid SessionId { get; private set; }
    public Guid UserId { get; private set; }
    public string Text { get; private set; } = null!;
    public DateTime? UpdatedAtUtc { get; private set; }
    public Guid? ParentCommentId { get; private set; }

    private SessionComment() { }

    public SessionComment(Guid sessionId, Guid userId, string text, DateTime nowUtc, Guid? parentCommentId = null)
    {
        SessionId = sessionId;
        UserId = userId;
        ParentCommentId = parentCommentId;
        CreatedAtUtc = nowUtc;
        Text = Validate(text);
    }

    public bool IsOwnedBy(Guid userId) => UserId == userId;

    public void Edit(string text, DateTime nowUtc)
    {
        Text = Validate(text);
        UpdatedAtUtc = nowUtc;
    }

    private static string Validate(string text)
    {
        var trimmed = text?.Trim() ?? "";
        if (trimmed.Length == 0) throw new DomainException("O comentário não pode ficar vazio.");
        if (trimmed.Length > TextMaxLength) throw new DomainException($"O comentário pode ter no máximo {TextMaxLength} caracteres.");
        return trimmed;
    }
}

/// <summary>Curtida num comentário: no máximo uma por pessoa (índice único no banco).</summary>
public class CommentLike : Entity
{
    public Guid CommentId { get; private set; }
    public Guid UserId { get; private set; }

    private CommentLike() { }

    public CommentLike(Guid commentId, Guid userId)
    {
        CommentId = commentId;
        UserId = userId;
    }
}

/// <summary>
/// Nota de "juiz" para uma sessão, de 0 a 10 com uma casa decimal (ex.: 6,5), como num campeonato de surf.
/// Uma por pessoa em cada sessão (pode ser alterada); o dono da sessão não dá nota para si mesmo.
/// </summary>
public class SessionScore : Entity
{
    public const decimal Min = 0m;
    public const decimal Max = 10m;

    public Guid SessionId { get; private set; }
    public Guid UserId { get; private set; }
    public decimal Score { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    private SessionScore() { }

    public SessionScore(Guid sessionId, Guid userId, decimal score)
    {
        SessionId = sessionId;
        UserId = userId;
        Score = Validate(score);
    }

    public void Change(decimal score, DateTime nowUtc)
    {
        Score = Validate(score);
        UpdatedAtUtc = nowUtc;
    }

    public static decimal Validate(decimal score)
    {
        if (score is < Min or > Max) throw new DomainException("A nota deve ficar entre 0 e 10.");
        if (decimal.Round(score, 1) != score) throw new DomainException("A nota pode ter no máximo uma casa decimal (ex.: 6,5).");
        return score;
    }
}

/// <summary>O que está sendo denunciado.</summary>
public enum ReportTarget
{
    Session,
    Comment
}

/// <summary>Denúncia de conteúdo, guardada para moderação (o painel de moderação vem depois).</summary>
public class ContentReport : Entity
{
    public const int ReasonMaxLength = 500;

    public Guid ReporterId { get; private set; }
    public ReportTarget TargetType { get; private set; }
    public Guid TargetId { get; private set; }
    public string Reason { get; private set; } = null!;

    private ContentReport() { }

    public ContentReport(Guid reporterId, ReportTarget targetType, Guid targetId, string reason)
    {
        var trimmed = reason?.Trim() ?? "";
        if (trimmed.Length == 0) throw new DomainException("Conte o motivo da denúncia.");
        if (trimmed.Length > ReasonMaxLength) throw new DomainException($"O motivo pode ter no máximo {ReasonMaxLength} caracteres.");

        ReporterId = reporterId;
        TargetType = targetType;
        TargetId = targetId;
        Reason = trimmed;
    }
}
