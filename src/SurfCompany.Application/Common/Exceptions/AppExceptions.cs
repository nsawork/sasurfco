namespace SurfCompany.Application.Common.Exceptions;

/// <summary>Conflito com um dado existente (ex.: e-mail já cadastrado). A API converte em 409.</summary>
public class ConflictException(string message) : Exception(message);

/// <summary>Logado, mas sem permissão para mexer nisso (ex.: editar a sessão de outra pessoa). A API converte em 403.</summary>
public class ForbiddenException(string message = "Você não tem permissão para fazer isso.") : Exception(message);

/// <summary>Falta de login ou credenciais inválidas. A API converte em 401.</summary>
public class UnauthorizedException(string message = "Não autenticado.") : Exception(message);

/// <summary>Recurso dependente de configuração ausente (ex.: armazenamento de imagens). A API converte em 503.</summary>
public class ServiceUnavailableException(string message) : Exception(message);

/// <summary>Dados inválidos, com a lista de erros por campo. A API converte em 400.</summary>
public class ValidationException(IDictionary<string, string[]> errors)
    : Exception("Um ou mais campos são inválidos.")
{
    public IDictionary<string, string[]> Errors { get; } = errors;

    public ValidationException(string field, string error)
        : this(new Dictionary<string, string[]> { [field] = [error] }) { }
}
