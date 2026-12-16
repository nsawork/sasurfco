using System.ComponentModel.DataAnnotations;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Forecasts;

namespace SurfCompany.API.Controllers;

[ApiController]
public sealed class ForecastsController(IForecastService forecasts) : ControllerBase
{
    /// <summary>Previsão hora a hora de um pico, a partir da hora atual (1 a 7 dias).</summary>
    [HttpGet("api/spots/{slug}/forecast")]
    [ProducesResponseType<SpotForecastDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status503ServiceUnavailable)]
    public Task<SpotForecastDto> GetForecast(string slug, [FromQuery, Range(1, 7)] int days = 3, CancellationToken cancellationToken = default) =>
        forecasts.GetSpotForecastAsync(slug, days, cancellationToken);

    /// <summary>Histórico: as previsões guardadas para as horas que já passaram (1 a 30 dias).</summary>
    [HttpGet("api/spots/{slug}/forecast/history")]
    [ProducesResponseType<SpotForecastDto>(StatusCodes.Status200OK)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status404NotFound)]
    public Task<SpotForecastDto> GetHistory(string slug, [FromQuery, Range(1, 30)] int days = 7, CancellationToken cancellationToken = default) =>
        forecasts.GetSpotHistoryAsync(slug, days, cancellationToken);

    /// <summary>Altura das ondas de todos os picos nas próximas horas (para o mapa e a linha do tempo).</summary>
    [HttpGet("api/forecast/map")]
    [ProducesResponseType<MapForecastDto>(StatusCodes.Status200OK)]
    public Task<MapForecastDto> GetMap([FromQuery, Range(1, 72)] int hours = 24, CancellationToken cancellationToken = default) =>
        forecasts.GetMapForecastAsync(hours, cancellationToken);
}
