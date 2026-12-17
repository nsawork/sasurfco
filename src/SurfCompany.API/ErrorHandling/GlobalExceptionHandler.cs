using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Domain.Common;

namespace SurfCompany.API.ErrorHandling;

/// <summary>
/// Converte exceções em respostas ProblemDetails (RFC 9457).
/// Erros inesperados viram 500 genérico: detalhes e stack trace ficam só no log.
/// </summary>
public sealed class GlobalExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<GlobalExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext httpContext, Exception exception, CancellationToken cancellationToken)
    {
        ProblemDetails problem = exception switch
        {
            ValidationException e => new HttpValidationProblemDetails(e.Errors)
            {
                Status = StatusCodes.Status400BadRequest,
                Title = "Requisição inválida",
                Detail = e.Errors.Values.SelectMany(v => v).FirstOrDefault() ?? e.Message
            },
            DomainException e => Problem(StatusCodes.Status400BadRequest, "Requisição inválida", e.Message),
            UnauthorizedException e => Problem(StatusCodes.Status401Unauthorized, "Não autorizado", e.Message),
            ForbiddenException e => Problem(StatusCodes.Status403Forbidden, "Proibido", e.Message),
            NotFoundException e => Problem(StatusCodes.Status404NotFound, "Não encontrado", e.Message),
            ConflictException e => Problem(StatusCodes.Status409Conflict, "Conflito", e.Message),
            BadHttpRequestException e => Problem(e.StatusCode, "Requisição inválida", "Requisição inválida ou grande demais."),
            ServiceUnavailableException e => Problem(StatusCodes.Status503ServiceUnavailable, "Indisponível", e.Message),
            _ => Problem(StatusCodes.Status500InternalServerError, "Erro interno", "Ocorreu um erro inesperado.")
        };

        if (problem.Status == StatusCodes.Status500InternalServerError)
            logger.LogError(exception, "Erro não tratado em {Method} {Path}", httpContext.Request.Method, httpContext.Request.Path);

        httpContext.Response.StatusCode = problem.Status!.Value;
        return await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            Exception = exception,
            ProblemDetails = problem
        });
    }

    private static ProblemDetails Problem(int status, string title, string detail) =>
        new() { Status = status, Title = title, Detail = detail };
}
