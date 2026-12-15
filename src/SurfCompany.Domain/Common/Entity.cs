namespace SurfCompany.Domain.Common;

/// <summary>
/// Base de todas as entidades: identidade (Guid) e data de criação em UTC.
/// </summary>
public abstract class Entity
{
    public Guid Id { get; protected set; } = Guid.NewGuid();
    public DateTime CreatedAtUtc { get; protected set; } = DateTime.UtcNow;
}
