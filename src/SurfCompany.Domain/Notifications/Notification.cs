using SurfCompany.Domain.Common;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Domain.Notifications;

/// <summary>O que aconteceu.</summary>
public enum NotificationType
{
    SessionLiked,
    SessionCommented,
    CommentReplied,
    CommentLiked,
    SessionScored,
    NewFollower,
    FriendRequest,
    FriendAccepted,

    /// <summary>Aviso automático sobre o mar numa praia favorita (qual aviso: <see cref="SeaAlertKind"/>).</summary>
    SeaAlert,

    /// <summary>Nova conquista ao publicar uma sessão (qual: AchievementId; a sessão que deu: SessionId).</summary>
    Achievement
}

/// <summary>Qual alerta do mar é.</summary>
public enum SeaAlertKind
{
    /// <summary>A melhor hora de amanhã, pelo mar ideal da pessoa (o alerta diário das 18h).</summary>
    BestOfDay,

    /// <summary>"Passou de 1 metrão!": uma favorita passa de 1 m de dia, hoje ou amanhã.</summary>
    OverOneMeter,

    /// <summary>"Uaradei chegando!": daqui a 2 ou 3 dias, muito sol e ondas boas.</summary>
    UaradeiComing,

    /// <summary>"Hoje é dia de Uaradei!": hoje, muito sol e ondas boas (aviso das 6h).</summary>
    UaradeiToday
}

/// <summary>
/// Aviso para um surfista ("Caio curtiu sua sessão", "Amanhã às 7h Maresias com 1,2 m e terral").
/// Guarda só referências (quem fez, qual sessão/comentário); nome, foto e texto são lidos na hora de mostrar,
/// então um nome trocado ou uma foto nova já aparecem certos.
/// </summary>
public class Notification : Entity
{
    public Guid RecipientId { get; private set; }

    /// <summary>Quem fez (null no alerta do mar, que vem do próprio app).</summary>
    public Guid? ActorId { get; private set; }

    public NotificationType Type { get; private set; }
    public Guid? SessionId { get; private set; }
    public Guid? CommentId { get; private set; }

    /// <summary>A nota dada (só em SessionScored).</summary>
    public decimal? Score { get; private set; }

    // Alerta do mar: qual pico, que hora, que tamanho e que vento.
    public string? SpotSlug { get; private set; }
    public DateTime? TargetTimeUtc { get; private set; }
    public double? WaveHeightM { get; private set; }
    public WindKind? WindKind { get; private set; }
    public double? WindSpeedKmh { get; private set; }
    public SeaAlertKind AlertKind { get; private set; }

    /// <summary>Qual conquista (só em Achievement), ex.: "sessoes-10", "pico-sao-pedro".</summary>
    public string? AchievementId { get; private set; }

    public DateTime? ReadAtUtc { get; private set; }

    private Notification() { }

    /// <summary>Aviso de uma pessoa para outra. Aviso para si mesmo não faz sentido: quem chama deve evitar.</summary>
    public static Notification Social(Guid recipientId, Guid actorId, NotificationType type, DateTime nowUtc,
        Guid? sessionId = null, Guid? commentId = null, decimal? score = null)
    {
        if (type is NotificationType.SeaAlert or NotificationType.Achievement) throw new DomainException("Aviso do próprio app não tem autor.");
        if (recipientId == actorId) throw new DomainException("Ninguém recebe aviso de si mesmo.");
        return new Notification
        {
            RecipientId = recipientId, ActorId = actorId, Type = type, CreatedAtUtc = nowUtc,
            SessionId = sessionId, CommentId = commentId, Score = score
        };
    }

    public static Notification SeaAlert(Guid recipientId, string spotSlug, DateTime targetTimeUtc, double waveHeightM,
        WindKind? windKind, DateTime nowUtc, SeaAlertKind kind = SeaAlertKind.BestOfDay, double? windSpeedKmh = null) => new()
    {
        RecipientId = recipientId, Type = NotificationType.SeaAlert, CreatedAtUtc = nowUtc,
        SpotSlug = spotSlug, TargetTimeUtc = targetTimeUtc, WaveHeightM = Math.Round(waveHeightM, 1), WindKind = windKind,
        AlertKind = kind, WindSpeedKmh = windSpeedKmh is { } w ? Math.Round(w, 1) : null
    };

    public static Notification Achievement(Guid recipientId, Guid sessionId, string achievementId, DateTime nowUtc) => new()
    {
        RecipientId = recipientId, Type = NotificationType.Achievement, CreatedAtUtc = nowUtc,
        SessionId = sessionId, AchievementId = achievementId
    };

    /// <summary>A pessoa mudou a nota: o mesmo aviso passa a mostrar a nota nova e volta a ser "novo".</summary>
    public void ChangeScore(decimal score, DateTime nowUtc)
    {
        Score = score;
        CreatedAtUtc = nowUtc;
        ReadAtUtc = null;
    }
}
