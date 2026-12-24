using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using SurfCompany.API.Auth;
using SurfCompany.Application.Common.Images;
using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Sessions;
using SurfCompany.Domain.Sessions;

namespace SurfCompany.API.Controllers;

/// <summary>Formulário de nova sessão: os campos + até 5 fotos, num envio "multipart" (como um formulário com anexos).</summary>
public sealed class CreateSessionForm
{
    [Required, MaxLength(140)] public string SpotSlug { get; set; } = "";
    [Required] public DateTime StartedAtUtc { get; set; }
    [Range(1, SurfSession.MaxDurationMinutes)] public int? DurationMinutes { get; set; }
    [Range(0, SurfSession.MaxWaveHeightM)] public double? WaveHeightM { get; set; }
    [MaxLength(SurfSession.CaptionMaxLength)] public string? Caption { get; set; }
    public SessionVisibility Visibility { get; set; } = SessionVisibility.Public;
    public List<IFormFile> Photos { get; set; } = [];
}

[ApiController]
public sealed class SessionsController(ISessionService sessions, ISurfSummaryService summaries) : ControllerBase
{
    /// <summary>Registra uma sessão (com até 5 fotos JPG/PNG/WEBP de até 5 MB cada).</summary>
    [Authorize]
    [EnableRateLimiting(RateLimitPolicies.Uploads)]
    [HttpPost("api/sessions")]
    [Consumes("multipart/form-data")]
    [RequestSizeLimit(SurfSession.MaxPhotos * ImageValidator.MaxBytes + 256 * 1024)]
    [RequestFormLimits(MultipartBodyLengthLimit = SurfSession.MaxPhotos * ImageValidator.MaxBytes + 256 * 1024)]
    [ProducesResponseType<SessionDto>(StatusCodes.Status201Created)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<SessionDto>> Create([FromForm] CreateSessionForm form, CancellationToken cancellationToken)
    {
        var streams = form.Photos.Select(f => (File: f, Stream: f.OpenReadStream())).ToList();
        try
        {
            // O nome original dos arquivos é ignorado: vem do cliente e não é confiável.
            var photos = streams.Select(x => new PhotoUpload(x.Stream, x.File.Length)).ToList();
            var request = new CreateSessionRequest(form.SpotSlug, form.StartedAtUtc, form.DurationMinutes, form.WaveHeightM, form.Caption, form.Visibility);
            var created = await sessions.CreateAsync(request, photos, cancellationToken);
            return CreatedAtAction(nameof(Get), new { id = created.Id }, created);
        }
        finally
        {
            foreach (var (_, stream) in streams) await stream.DisposeAsync();
        }
    }

    /// <summary>Uma sessão (as privadas só para o dono).</summary>
    [HttpGet("api/sessions/{id:guid}")]
    [ProducesResponseType<SessionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<SessionDto> Get(Guid id, CancellationToken cancellationToken) => sessions.GetAsync(id, cancellationToken);

    /// <summary>A previsão do dia inteiro da sessão (horas de 00h a 23h e marés), para o gráfico do mar.</summary>
    [HttpGet("api/sessions/{id:guid}/sea-day")]
    [ProducesResponseType<SpotForecastDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<SpotForecastDto> SeaDay(Guid id, CancellationToken cancellationToken) => sessions.GetSeaDayAsync(id, cancellationToken);

    [Authorize]
    [EnableRateLimiting(RateLimitPolicies.Uploads)]
    [HttpPut("api/sessions/{id:guid}")]
    [ProducesResponseType<SessionDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public Task<SessionDto> Update(Guid id, UpdateSessionRequest request, CancellationToken cancellationToken) =>
        sessions.UpdateAsync(id, request, cancellationToken);

    [Authorize]
    [EnableRateLimiting(RateLimitPolicies.Uploads)]
    [HttpDelete("api/sessions/{id:guid}")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status403Forbidden)]
    public async Task<IActionResult> Delete(Guid id, CancellationToken cancellationToken)
    {
        await sessions.DeleteAsync(id, cancellationToken);
        return NoContent();
    }

    /// <summary>Sessões de um surfista, das mais novas para as mais antigas (cursor = marcador da próxima página).</summary>
    [HttpGet("api/profiles/{username}/sessions")]
    [ProducesResponseType<SessionPage>(StatusCodes.Status200OK)]
    public Task<SessionPage> ListByUser(string username, [FromQuery] string? cursor, [FromQuery] int pageSize = SessionQueries.DefaultPageSize,
        [FromQuery] DateTime? fromUtc = null, [FromQuery] DateTime? toUtc = null, CancellationToken cancellationToken = default) =>
        sessions.ListByUserAsync(username, cursor, pageSize, cancellationToken, fromUtc, toUtc);

    /// <summary>Números do perfil: sessões, praias visitadas, seguidores, seguindo e amigos.</summary>
    [HttpGet("api/profiles/{username}/stats")]
    [ProducesResponseType<UserStatsDto>(StatusCodes.Status200OK)]
    public Task<UserStatsDto> Stats(string username, CancellationToken cancellationToken) =>
        sessions.GetStatsAsync(username, cancellationToken);

    /// <summary>
    /// Resumo do surfista: números, dias surfados, praias, mar ideal, recordes e meses (year vazio = desde sempre;
    /// year + month = só aquele mês).
    /// </summary>
    [HttpGet("api/profiles/{username}/summary")]
    [ProducesResponseType<SurfSummaryDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<SurfSummaryDto> Summary(string username, [FromQuery, Range(2000, 2100)] int? year, [FromQuery, Range(1, 12)] int? month,
        CancellationToken cancellationToken) =>
        summaries.GetAsync(username, year, cancellationToken, month);
}
