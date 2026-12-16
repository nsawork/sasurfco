using Microsoft.Extensions.DependencyInjection;

namespace SurfCompany.Application.Spots;

public static class SpotsModule
{
    public static IServiceCollection AddSpotsModule(this IServiceCollection services)
    {
        services.AddScoped<ISpotService, SpotService>();
        services.AddScoped<IFavoriteService, FavoriteService>();
        return services;
    }
}
