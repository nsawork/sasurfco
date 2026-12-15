using System.Linq.Expressions;
using Microsoft.EntityFrameworkCore;
using SurfCompany.Application.Common.Exceptions;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Domain.Spots;

namespace SurfCompany.Application.Spots;

public sealed class SpotService(IAppDbContext db) : ISpotService
{
    // Expressão (não método) para o EF traduzir em SQL e buscar só as colunas usadas.
    private static readonly Expression<Func<SurfSpot, SpotDto>> ToDto = s =>
        new SpotDto(s.Id, s.Name, s.Slug, s.Region, s.Country, s.Latitude, s.Longitude, s.Description);

    public async Task<IReadOnlyList<SpotDto>> ListAsync(CancellationToken cancellationToken) =>
        await db.SurfSpots
            .AsNoTracking()
            .OrderBy(s => s.Country).ThenBy(s => s.Name)
            .Select(ToDto)
            .ToListAsync(cancellationToken);

    public async Task<SpotDto> GetBySlugAsync(string slug, CancellationToken cancellationToken)
    {
        var normalized = slug.Trim().ToLowerInvariant();

        return await db.SurfSpots
            .AsNoTracking()
            .Where(s => s.Slug == normalized)
            .Select(ToDto)
            .SingleOrDefaultAsync(cancellationToken)
            ?? throw new NotFoundException("Pico", slug);
    }
}
