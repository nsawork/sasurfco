using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using SurfCompany.Application.Sessions;

namespace SurfCompany.API.Controllers;

/// <summary>As minhas conquistas (selos). Sempre de quem está logado.</summary>
[ApiController]
[Authorize]
public sealed class AchievementsController(IAchievementService achievements) : ControllerBase
{
    /// <summary>Todas, conquistadas ou não (com o progresso).</summary>
    [HttpGet("api/me/achievements")]
    [ProducesResponseType<IReadOnlyList<AchievementDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<AchievementDto>> Mine(CancellationToken cancellationToken) => achievements.GetMineAsync(cancellationToken);

    /// <summary>As que uma sessão minha acabou de dar ao ser publicada (para o aviso "Nova conquista!").</summary>
    [HttpGet("api/me/achievements/from-session/{sessionId:guid}")]
    [ProducesResponseType<IReadOnlyList<AchievementDto>>(StatusCodes.Status200OK)]
    public Task<IReadOnlyList<AchievementDto>> FromSession(Guid sessionId, CancellationToken cancellationToken) =>
        achievements.NewFromSessionAsync(sessionId, cancellationToken);
}
