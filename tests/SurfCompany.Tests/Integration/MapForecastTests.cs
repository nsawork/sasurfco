using System.Net.Http.Json;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using SurfCompany.Application.Forecasts;
using SurfCompany.Infrastructure.Persistence;

namespace SurfCompany.Tests.Integration;

/// <summary>Fábrica própria: começa com o cache de previsão vazio, para contar as buscas ao provedor.</summary>
public sealed class MapForecastTests(ApiFactory factory) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Mapa_busca_uma_vez_por_ponto_de_previsao_e_traz_todos_os_picos()
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var spots = await scope.ServiceProvider.GetRequiredService<AppDbContext>().SurfSpots.AsNoTracking().ToListAsync();
        var points = spots.Select(s => (s.ForecastPointLatitude, s.ForecastPointLongitude)).Distinct().Count();
        var before = factory.Forecasts.Calls;

        var map = await factory.CreateClient().GetFromJsonAsync<MapForecastDto>("/api/forecast/map?hours=24", ApiJson.Options);

        // Picos que dividem o mesmo ponto (ex.: os do Guarujá virados para leste) viram uma busca só.
        Assert.True(points < spots.Count);
        Assert.Equal(points, factory.Forecasts.Calls - before);
        Assert.Equal(spots.Count, map!.Spots.Count);
        Assert.All(map.Spots, s => Assert.NotNull(s.WaveHeightsM[0])); // todos com previsão, inclusive os que dividem ponto

        // Pedir de novo logo em seguida usa o que foi guardado (nenhuma busca nova).
        var again = factory.Forecasts.Calls;
        await factory.CreateClient().GetFromJsonAsync<MapForecastDto>("/api/forecast/map?hours=24", ApiJson.Options);
        Assert.Equal(again, factory.Forecasts.Calls);
    }
}
