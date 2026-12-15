using Microsoft.Extensions.DependencyInjection;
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
        return services;
    }
}
