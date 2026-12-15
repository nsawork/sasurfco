namespace SurfCompany.Domain.Common;

/// <summary>
/// Violação de uma regra de negócio. A API converte em resposta 400.
/// </summary>
public class DomainException(string message) : Exception(message);
