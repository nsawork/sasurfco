using System.ComponentModel.DataAnnotations;
using SurfCompany.Application.Forecasts;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.Application.Sessions;

/// <summary>Uma foto enviada pelo usuário (o conteúdo é validado pelos bytes antes de qualquer coisa).</summary>
public sealed record PhotoUpload(Stream Content, long Length);

public sealed record CreateSessionRequest(
    [Required, MaxLength(140)] string SpotSlug,
    [Required] DateTime StartedAtUtc,
    [Range(1, SurfSession.MaxDurationMinutes)] int? DurationMinutes,
    [Range(0, SurfSession.MaxWaveHeightM)] double? WaveHeightM,
    [MaxLength(SurfSession.CaptionMaxLength)] string? Caption,
    SessionVisibility Visibility = SessionVisibility.Public);

public sealed record UpdateSessionRequest(
    [Required] DateTime StartedAtUtc,
    [Range(1, SurfSession.MaxDurationMinutes)] int? DurationMinutes,
    [Range(0, SurfSession.MaxWaveHeightM)] double? WaveHeightM,
    [MaxLength(SurfSession.CaptionMaxLength)] string? Caption,
    SessionVisibility Visibility = SessionVisibility.Public);

public sealed record SessionAuthorDto(string Username, string DisplayName, string? AvatarUrl);

public sealed record SessionSpotDto(string Slug, string Name, string Region);

/// <summary>Um comentário resumido, para o feed ir mostrando um de cada vez embaixo da foto.</summary>
public sealed record CommentPreviewDto(SessionAuthorDto Author, string Text);

/// <summary>
/// Uma sessão como o app mostra: autor, pico, fotos, condições daquela hora, curtidas, comentários e a nota
/// dos juízes (média com 2 casas, ex.: 6,77). Os campos "...ByMe/My..." dependem de quem está vendo.
/// IsLocked = visitante sem conta: fotos só borradas, sem legenda nem comentários (o app mostra o cadeado).
/// </summary>
public sealed record SessionDto(
    Guid Id,
    SessionAuthorDto Author,
    SessionSpotDto Spot,
    DateTime StartedAtUtc,
    int? DurationMinutes,
    double? WaveHeightM,
    string? Caption,
    SessionVisibility Visibility,
    DateTime CreatedAtUtc,
    DateTime? UpdatedAtUtc,
    IReadOnlyList<string> PhotoUrls,
    SessionConditions? Conditions,
    int LikeCount,
    int CommentCount,
    bool LikedByMe,
    decimal? ScoreAverage,
    int ScoreCount,
    decimal? MyScore,
    bool IsMine,
    IReadOnlyList<CommentPreviewDto> RecentComments,
    bool IsLocked);

/// <summary>Uma página de sessões. NextCursor = marcador para buscar a próxima (null = acabou).</summary>
public sealed record SessionPage(IReadOnlyList<SessionDto> Items, string? NextCursor);

/// <summary>Números do perfil.</summary>
public sealed record UserStatsDto(int Sessions, int SpotsVisited, int Followers, int Following, int Friends);

public interface ISessionService
{
    Task<SessionDto> CreateAsync(CreateSessionRequest request, IReadOnlyList<PhotoUpload> photos, CancellationToken cancellationToken);

    Task<SessionDto> GetAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>A previsão do dia inteiro da sessão (horas e marés), para o gráfico "O mar naquela hora".</summary>
    Task<SpotForecastDto> GetSeaDayAsync(Guid id, CancellationToken cancellationToken);

    Task<SessionDto> UpdateAsync(Guid id, UpdateSessionRequest request, CancellationToken cancellationToken);

    Task DeleteAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>Sessões de uma pessoa (as privadas só aparecem para a própria pessoa).</summary>
    /// <summary>Sessões de alguém (fromUtc/toUtc: só as que começaram nesse intervalo, ex.: as do mês no resumo).</summary>
    Task<SessionPage> ListByUserAsync(string username, string? cursor, int pageSize, CancellationToken cancellationToken,
        DateTime? fromUtc = null, DateTime? toUtc = null);

    Task<UserStatsDto> GetStatsAsync(string username, CancellationToken cancellationToken);
}
