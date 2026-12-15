namespace SurfCompany.Application.Common.Exceptions;

/// <summary>
/// Recurso inexistente. A API converte em resposta 404.
/// </summary>
public class NotFoundException(string resource, object key)
    : Exception($"{resource} \"{key}\" não foi encontrado.");
