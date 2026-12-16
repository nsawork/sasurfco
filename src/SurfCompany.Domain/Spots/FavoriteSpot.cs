using SurfCompany.Domain.Common;

namespace SurfCompany.Domain.Spots;

/// <summary>Pico marcado como favorito por um usuário (no máximo uma vez: garantido por índice único).</summary>
public class FavoriteSpot : Entity
{
    public Guid UserId { get; private set; }
    public Guid SpotId { get; private set; }

    private FavoriteSpot() { }

    public FavoriteSpot(Guid userId, Guid spotId)
    {
        UserId = userId;
        SpotId = spotId;
    }
}
