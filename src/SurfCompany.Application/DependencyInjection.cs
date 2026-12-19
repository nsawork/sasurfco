using Microsoft.Extensions.DependencyInjection;
using SurfCompany.Application.Forecasts;
using SurfCompany.Application.Notifications;
using SurfCompany.Application.Profiles;
using SurfCompany.Application.Sessions;
using SurfCompany.Application.Social;
using SurfCompany.Application.Spots;

namespace SurfCompany.Application;

public static class DependencyInjection
{
    /// <summary>
    /// Registra todos os módulos. Módulo novo = uma pasta nova + uma linha aqui.
    /// </summary>
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSpotsModule();
        services.AddProfilesModule();
        services.AddForecastsModule();
        services.AddSessionsModule();
        services.AddSocialModule();
        services.AddNotificationsModule();
        return services;
    }
}
