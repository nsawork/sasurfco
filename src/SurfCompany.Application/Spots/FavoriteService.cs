using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Application.Spots;

public interface IFavoriteService
{
    Task<IReadOnlyList<SpotDto>> ListMineAsync(CancellationToken cancellationToken);

    /// <summary>Marca como favorito. Repetir não dá erro (idempotente).</summary>
    Task AddAsync(string slug, CancellationToken cancellationToken);

    /// <summary>Tira dos favoritos. Repetir não dá erro (idempotente).</summary>
    Task RemoveAsync(string slug, CancellationToken cancellationToken);
}

/// <summary>Favoritos de quem está logado. O usuário vem do token, nunca de um parâmetro.</summary>
public sealed class FavoriteService(IAppDbContext db, ICurrentUser currentUser) : IFavoriteService
{
    public async Task<IReadOnlyList<SpotDto>> ListMineAsync(CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        return await db.FavoriteSpots.AsNoTracking()
            .Where(f => f.UserId == userId)
            .Join(db.SurfSpots, f => f.SpotId, s => s.Id, (f, s) => s)
            .OrderBy(s => s.Name)
            .Select(s => new SpotDto(s.Id, s.Name, s.Slug, s.Region, s.Country, s.Latitude, s.Longitude, s.Description))
            .ToListAsync(cancellationToken);
    }

    public async Task AddAsync(string slug, CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        var spotId = await FindSpotIdAsync(slug, cancellationToken);

        if (await db.FavoriteSpots.AnyAsync(f => f.UserId == userId && f.SpotId == spotId, cancellationToken)) return;

        db.FavoriteSpots.Add(new FavoriteSpot(userId, spotId));
        await db.SaveChangesAsync(cancellationToken);
    }

    public async Task RemoveAsync(string slug, CancellationToken cancellationToken)
    {
        var userId = currentUser.RequireUserId();
        var spotId = await FindSpotIdAsync(slug, cancellationToken);

        await db.FavoriteSpots
            .Where(f => f.UserId == userId && f.SpotId == spotId)
            .ExecuteDeleteAsync(cancellationToken);
    }

    private async Task<Guid> FindSpotIdAsync(string slug, CancellationToken cancellationToken)
    {
        var normalized = slug.Trim().ToLowerInvariant();
        var id = await db.SurfSpots.Where(s => s.Slug == normalized).Select(s => (Guid?)s.Id).SingleOrDefaultAsync(cancellationToken);
        return id ?? throw new NotFoundException("Pico", slug);
    }
}
