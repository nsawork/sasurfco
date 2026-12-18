using SurfCompany.Domain.Common;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Domain.Sessions;

/// <summary>Quem pode ver a sessão.</summary>
public enum SessionVisibility
{
    /// <summary>Aparece no feed e no perfil para todo mundo.</summary>
    Public,

    /// <summary>Só o dono vê (um diário pessoal).</summary>
    Private
}

/// <summary>
/// Sessão de surf registrada por um usuário: em qual pico, quando, quanto tempo, a legenda, as fotos e
/// as condições do mar naquela hora (copiadas da previsão no momento em que a sessão é criada).
/// Publicada como "Pública", ela é o próprio post do feed: não existe outra tabela de publicações.
/// </summary>
public class SurfSession : Entity
{
    public const int CaptionMaxLength = 2200;
    public const int MaxPhotos = 5;
    public const int MaxDurationMinutes = 12 * 60;
    public const double MaxWaveHeightM = 30;

    /// <summary>Folga para relógios um pouco adiantados: a sessão não pode começar no futuro.</summary>
    public static readonly TimeSpan FutureTolerance = TimeSpan.FromMinutes(15);

    private readonly List<SessionPhoto> _photos = [];

    public Guid UserId { get; private set; }
    public Guid SpotId { get; private set; }

    /// <summary>
    /// Número crescente gerado pelo banco (1, 2, 3...). Ordena o feed sem empate e serve de "marcador"
    /// da página seguinte: "me dê as sessões com número menor que X".
    /// </summary>
    public long Sequence { get; private set; }

    public DateTime StartedAtUtc { get; private set; }
    public int? DurationMinutes { get; private set; }

    /// <summary>Altura que o próprio surfista sentiu (pode ser diferente da previsão).</summary>
    public double? WaveHeightM { get; private set; }

    /// <summary>Legenda da publicação (aparece junto da foto, como no Instagram).</summary>
    public string? Caption { get; private set; }

    public SessionVisibility Visibility { get; private set; }
    public DateTime? UpdatedAtUtc { get; private set; }

    /// <summary>Condições do mar naquela hora, segundo a previsão (null se não havia previsão guardada).</summary>
    public SessionConditions? Conditions { get; private set; }

    public IReadOnlyList<SessionPhoto> Photos => _photos;

    private SurfSession() { }

    public SurfSession(Guid userId, Guid spotId, SessionDetails details, SessionConditions? conditions, DateTime nowUtc)
    {
        UserId = userId;
        SpotId = spotId;
        CreatedAtUtc = nowUtc;
        Apply(details, nowUtc);
        Conditions = conditions;
    }

    public bool IsOwnedBy(Guid userId) => UserId == userId;

    /// <summary>Edita os dados (o pico não muda depois de publicada).</summary>
    public void Update(SessionDetails details, DateTime nowUtc)
    {
        Apply(details, nowUtc);
        UpdatedAtUtc = nowUtc;
    }

    /// <summary>Troca as condições do mar (quando o horário da sessão muda, valem as da nova hora).</summary>
    public void ReplaceConditions(SessionConditions? conditions) => Conditions = conditions;

    public SessionPhoto AddPhoto(string url, string storageId)
    {
        if (_photos.Count >= MaxPhotos) throw new DomainException($"Uma sessão pode ter no máximo {MaxPhotos} fotos.");
        var photo = new SessionPhoto(Id, url, storageId, _photos.Count);
        _photos.Add(photo);
        return photo;
    }

    private void Apply(SessionDetails details, DateTime nowUtc)
    {
        var started = UtcTime.Normalize(details.StartedAtUtc);
        if (started > nowUtc + FutureTolerance) throw new DomainException("A sessão não pode começar no futuro.");
        if (details.DurationMinutes is < 1 or > MaxDurationMinutes)
            throw new DomainException($"A duração deve ficar entre 1 minuto e {MaxDurationMinutes / 60} horas.");
        if (details.WaveHeightM is < 0 or > MaxWaveHeightM)
            throw new DomainException($"A altura das ondas deve ficar entre 0 e {MaxWaveHeightM} m.");

        var caption = string.IsNullOrWhiteSpace(details.Caption) ? null : details.Caption.Trim();
        if (caption?.Length > CaptionMaxLength) throw new DomainException($"A legenda pode ter no máximo {CaptionMaxLength} caracteres.");

        StartedAtUtc = started;
        DurationMinutes = details.DurationMinutes;
        WaveHeightM = details.WaveHeightM is { } h ? Math.Round(h, 1) : null;
        Caption = caption;
        Visibility = details.Visibility;
    }
}

/// <summary>O que o surfista preenche ao criar ou editar a sessão.</summary>
public sealed record SessionDetails(
    DateTime StartedAtUtc,
    int? DurationMinutes,
    double? WaveHeightM,
    string? Caption,
    SessionVisibility Visibility);

/// <summary>
/// "Foto" da previsão na hora da sessão. É copiada (e não calculada de novo depois) porque a previsão
/// guardada é apagada/atualizada com o tempo, e a sessão precisa lembrar como o mar estava.
/// </summary>
public sealed record SessionConditions(
    double? WaveHeightM,
    double? WavePeriodS,
    double? WaveDirectionDeg,
    double? SwellHeightM,
    double? SwellPeriodS,
    double? SwellDirectionDeg,
    double? WindSpeedKmh,
    double? WindDirectionDeg,
    WindKind? WindKind,
    double? SeaLevelM,
    double? EnergyJm2);

/// <summary>Foto de uma sessão, guardada no armazenamento externo (Cloudinary). Order = posição no carrossel.</summary>
public class SessionPhoto : Entity
{
    public Guid SessionId { get; private set; }
    public string Url { get; private set; } = null!;
    public string StorageId { get; private set; } = null!;
    public int Order { get; private set; }

    private SessionPhoto() { }

    internal SessionPhoto(Guid sessionId, string url, string storageId, int order)
    {
        SessionId = sessionId;
        Url = url;
        StorageId = storageId;
        Order = order;
    }
}
