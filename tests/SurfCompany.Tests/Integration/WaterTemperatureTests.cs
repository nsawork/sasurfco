using System.Net.Http.Json;
using Microsoft.Extensions.DependencyInjection;
using SurfCompany.Application.Forecasts;

namespace SurfCompany.Tests.Integration;

/// <summary>Temperatura da água só do satélite: sem medida (ou medida velha demais), não mostra água nem roupa.</summary>
public sealed class WaterTemperatureTests
{
    private static async Task<int> RefreshAsync(ApiFactory factory)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        return await scope.ServiceProvider.GetRequiredService<IWaterTemperatureService>().RefreshAsync(CancellationToken.None);
    }

    /// <summary>Cada teste com a sua própria API e banco (o estado do satélite falso muda por teste).</summary>
    private static async Task WithApiAsync(Func<ApiFactory, Task> test)
    {
        var factory = new ApiFactory();
        await factory.InitializeAsync();
        try { await test(factory); }
        finally { await ((IAsyncLifetime)factory).DisposeAsync(); }
    }

    private static async Task<ForecastHourDto> FirstHourAsync(ApiFactory factory) =>
        (await factory.CreateClient().GetFromJsonAsync<SpotForecastDto>("/api/spots/maresias/forecast?days=1", ApiJson.Options))!.Hours[0];

    [Fact]
    public Task Sem_medida_do_satelite_fica_sem_agua_e_sem_roupa() => WithApiAsync(async factory =>
    {
        factory.Water.TempC = null;
        await RefreshAsync(factory);

        var hour = await FirstHourAsync(factory);

        Assert.Null(hour.WaterTempC);
        Assert.Null(hour.Wetsuit);
    });

    [Fact]
    public Task Medida_com_mais_de_7_dias_nao_e_mostrada() => WithApiAsync(async factory =>
    {
        factory.Water.MeasuredAtUtc = DateTime.UtcNow.AddDays(-9);
        await RefreshAsync(factory);

        Assert.Null((await FirstHourAsync(factory)).WaterTempC);
    });

    [Fact]
    public Task Atualiza_no_maximo_a_cada_12_horas_por_pico() => WithApiAsync(async factory =>
    {
        var first = await RefreshAsync(factory);
        var callsAfterFirst = factory.Water.Calls;
        var second = await RefreshAsync(factory);

        Assert.True(first > 0);
        Assert.Equal(0, second);
        Assert.Equal(callsAfterFirst, factory.Water.Calls);
    });
}
