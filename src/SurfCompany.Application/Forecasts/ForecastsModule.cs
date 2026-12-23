using Microsoft.Extensions.DependencyInjection;

namespace SurfCompany.Application.Forecasts;

public static class ForecastsModule
{
    public static IServiceCollection AddForecastsModule(this IServiceCollection services)
    {
        services.AddSingleton<ForecastRefreshLock>();
        services.AddScoped<IForecastService, ForecastService>();
        services.AddScoped<IWaterTemperatureService, WaterTemperatureService>();
        services.AddScoped<IWaveCalibrationService, WaveCalibrationService>();
        return services;
    }
}
