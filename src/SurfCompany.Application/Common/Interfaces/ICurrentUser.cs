namespace SurfCompany.Application.Common.Interfaces;

/// <summary>
/// Quem está fazendo a requisição, lido do token JWT validado pelo servidor.
/// Nunca vem de um campo enviado pelo front.
/// </summary>
public interface ICurrentUser
{
    Guid? UserId { get; }

    /// <summary>Id do usuário logado; lança 401 se não houver login.</summary>
    Guid RequireUserId();
}
