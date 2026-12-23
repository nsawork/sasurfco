using System.Globalization;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Extensions.Options;
using SurfCompany.Application.Forecasts;
using SurfCompany.Domain.Forecasts;

namespace SurfCompany.Infrastructure.Forecasts;

/// <summary>Configuração da Open-Meteo (seção "OpenMeteo"). A ApiKey só existe no plano pago e fica fora do repositório.</summary>
public sealed class OpenMeteoOptions
{
    public const string SectionName = "OpenMeteo";

    public string MarineBaseUrl { get; set; } = "https://marine-api.open-meteo.com";
    public string WeatherBaseUrl { get; set; } = "https://api.open-meteo.com";
    public string? ApiKey { get; set; }

    /// <summary>
    /// Modelo de ondas: Météo-France MFWAM, grade de ~9 km (o GFS Wave de ~25 km punha várias praias no mesmo ponto
    /// de mar aberto e exagerava a onda). Comparado com o Surfguru em 2026-12-23: período e direção batem.
    /// </summary>
    public string WaveModel { get; set; } = "meteofrance_wave";
    public string WaveModelLabel { get; set; } = "Météo-France MFWAM";

    /// <summary>Modelo de vento: europeu ECMWF IFS (comparado com o Surfguru em 2026-12-24: direção igual em São Pedro, GFS errava ~50° em Maresias).</summary>
    public string WindModel { get; set; } = "ecmwf_ifs025";
    public string WindModelLabel { get; set; } = "ECMWF IFS";

    /// <summary>Maré (nível do mar): sem "models", a Open-Meteo usa o modelo de correntes da Météo-France (~8 km).</summary>
    public string TideModelLabel { get; set; } = "maré Météo-France (estimada)";
}

/// <summary>
/// Busca ondas e maré (Marine API) e vento (Forecast API) na Open-Meteo, em paralelo, e junta tudo por hora.
/// Dados CC BY 4.0: o app exibe o crédito (SourceName). Uso gratuito apenas não comercial.
/// </summary>
public sealed class OpenMeteoForecastProvider(HttpClient http, IOptions<OpenMeteoOptions> options) : IForecastProvider
{
    private readonly OpenMeteoOptions _options = options.Value;

    public string SourceName =>
        $"Open-Meteo.com · {_options.WaveModelLabel} · vento {_options.WindModelLabel} · {_options.TideModelLabel}";

    public async Task<IReadOnlyList<ForecastHourData>> GetHourlyAsync(double latitude, double longitude, int days, CancellationToken cancellationToken) =>
        (await GetHourlyManyAsync([(latitude, longitude)], days, cancellationToken))[0];

    /// <summary>
    /// Vários pontos numa consulta só (a Open-Meteo aceita latitudes e longitudes separadas por vírgula): o mapa inteiro
    /// sai em 4 consultas (ondas, vento, maré, clima) em vez de 4 por praia. Com 108 consultas por atualização, o
    /// endereço do Render (dividido com outros sites) recebia "429 muitos pedidos" e a previsão não atualizava.
    /// </summary>
    public async Task<IReadOnlyList<IReadOnlyList<ForecastHourData>>> GetHourlyManyAsync(
        IReadOnlyList<(double Latitude, double Longitude)> points, int days, CancellationToken cancellationToken)
    {
        // Sempre com ponto decimal: no Windows em português, -23.79 viraria "-23,79" e a API recusaria.
        var lat = string.Join(',', points.Select(p => p.Latitude.ToString("0.####", CultureInfo.InvariantCulture)));
        var lon = string.Join(',', points.Select(p => p.Longitude.ToString("0.####", CultureInfo.InvariantCulture)));
        var key = string.IsNullOrWhiteSpace(_options.ApiKey) ? "" : $"&apikey={Uri.EscapeDataString(_options.ApiKey)}";

        var marineUrl = $"{_options.MarineBaseUrl.TrimEnd('/')}/v1/marine?latitude={lat}&longitude={lon}" +
                        "&hourly=wave_height,wave_direction,wave_period,swell_wave_height,swell_wave_direction,swell_wave_period" +
                        $"&models={_options.WaveModel}&timezone=UTC&past_days=1&forecast_days={days}{key}";
        var windUrl = $"{_options.WeatherBaseUrl.TrimEnd('/')}/v1/forecast?latitude={lat}&longitude={lon}" +
                      "&hourly=wind_speed_10m,wind_direction_10m,wind_gusts_10m" +
                      $"&models={_options.WindModel}&wind_speed_unit=kmh&timezone=UTC&past_days=1&forecast_days={days}{key}";

        // Maré (modelo de correntes, sem "models"). A temperatura da água vem do satélite (NASA MUR), não daqui.
        var tideUrl = $"{_options.MarineBaseUrl.TrimEnd('/')}/v1/marine?latitude={lat}&longitude={lon}" +
                      $"&hourly=sea_level_height_msl&timezone=UTC&past_days=1&forecast_days={days}{key}";
        // Clima com o modelo padrão da região (sem "models"): ar, chuva, nuvens, tipo de tempo, UV e dia/noite.
        var weatherUrl = $"{_options.WeatherBaseUrl.TrimEnd('/')}/v1/forecast?latitude={lat}&longitude={lon}" +
                         "&hourly=temperature_2m,apparent_temperature,precipitation_probability,precipitation,cloud_cover,weather_code,uv_index,is_day" +
                         $"&timezone=UTC&past_days=1&forecast_days={days}{key}";

        // Uma consulta de cada vez (não as 4 juntas): menos "rajada" de pedidos para o limite da Open-Meteo.
        var marine = await GetManyAsync(marineUrl, points.Count, cancellationToken);
        // Vento e clima ficam em outro endereço da Open-Meteo, que às vezes barra o Render (429): são extras, e as ondas
        // são salvas mesmo assim (a hora guardada mantém o último vento/clima que tinha).
        var wind = await GetExtraAsync(windUrl, points.Count, cancellationToken);
        var tide = await GetExtraAsync(tideUrl, points.Count, cancellationToken);
        var weather = await GetExtraAsync(weatherUrl, points.Count, cancellationToken);
        return Enumerable.Range(0, points.Count)
            .Select(p => Assemble(marine[p], wind?[p], tide?[p], weather?[p]))
            .ToList();
    }

    /// <summary>Junta, para um ponto, ondas, vento, maré e clima por hora.</summary>
    private static IReadOnlyList<ForecastHourData> Assemble(Hourly marine, Hourly? wind, Hourly? tide, Hourly? weather)
    {
        var windIndex = wind?.Times.Select((t, i) => (t, i)).ToDictionary(x => x.t, x => x.i);
        var tideIndex = tide?.Times.Select((t, i) => (t, i)).ToDictionary(x => x.t, x => x.i);
        var weatherIndex = weather?.Times.Select((t, i) => (t, i)).ToDictionary(x => x.t, x => x.i);

        return marine.Times
            .Select((time, i) =>
            {
                var w = windIndex is not null && windIndex.TryGetValue(time, out var j) ? j : -1;
                double? Wind(string name) => w >= 0 ? wind!.Get(name, w) : null;
                var k = tideIndex is not null && tideIndex.TryGetValue(time, out var ti) ? ti : -1;
                var c = weatherIndex is not null && weatherIndex.TryGetValue(time, out var wi) ? wi : -1;
                double? Tide(string name) => k >= 0 ? tide!.Get(name, k) : null;
                double? Weather(string name) => c >= 0 ? weather!.Get(name, c) : null;
                var height = marine.Get("wave_height", i);
                var period = marine.Get("wave_period", i);
                // Altura E período zero = célula da grade em terra (não existe mar "parado" no modelo).
                // Melhor mostrar "sem dado" do que um 0 m falso.
                if (height == 0 && period == 0) height = period = null;

                return new ForecastHourData(time, new ForecastValues(
                    WaveHeightM: height,
                    WavePeriodS: period,
                    WaveDirectionDeg: marine.Get("wave_direction", i),
                    SwellHeightM: marine.Get("swell_wave_height", i),
                    SwellPeriodS: marine.Get("swell_wave_period", i),
                    SwellDirectionDeg: marine.Get("swell_wave_direction", i),
                    WindSpeedKmh: Wind("wind_speed_10m"),
                    WindDirectionDeg: Wind("wind_direction_10m"),
                    WindGustKmh: Wind("wind_gusts_10m"),
                    SeaLevelM: Tide("sea_level_height_msl"),
                    AirTempC: Weather("temperature_2m"),
                    ApparentTempC: Weather("apparent_temperature"),
                    RainChancePct: Weather("precipitation_probability"),
                    RainMm: Weather("precipitation"),
                    CloudCoverPct: Weather("cloud_cover"),
                    WeatherCode: Weather("weather_code") is { } code ? (int)code : null,
                    UvIndex: Weather("uv_index"),
                    IsDay: Weather("is_day") is { } day ? day >= 1 : null));
            })
            .ToList();
    }

    /// <summary>
    /// Resposta de vários pontos: com um ponto vem um objeto { "hourly": ... }; com vários, uma lista deles, na mesma
    /// ordem das coordenadas pedidas.
    /// </summary>
    private async Task<IReadOnlyList<Hourly>> GetManyAsync(string url, int count, CancellationToken cancellationToken)
    {
        var root = await http.GetFromJsonAsync<JsonElement>(url, cancellationToken);
        var items = root.ValueKind == JsonValueKind.Array ? root.EnumerateArray().ToList() : [root];
        if (items.Count != count) throw new InvalidOperationException($"A Open-Meteo devolveu {items.Count} pontos, esperado {count}.");
        return items.Select(item => Hourly.From(item.Deserialize<OpenMeteoResponse>())).ToList();
    }

    /// <summary>Quanto esperar por vento, maré ou clima antes de desistir (as ondas não esperam por eles).</summary>
    private static readonly TimeSpan ExtraTimeout = TimeSpan.FromSeconds(90);

    /// <summary>
    /// Vento, maré e clima são extras: qualquer falha (429 da Open-Meteo, tempo esgotado, resposta estranha) vira null e
    /// as ondas são salvas mesmo assim. Só repassa o cancelamento pedido por quem chamou (ex.: a API desligando).
    /// </summary>
    private async Task<IReadOnlyList<Hourly>?> GetExtraAsync(string url, int count, CancellationToken cancellationToken)
    {
        using var limit = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        limit.CancelAfter(ExtraTimeout);
        try
        {
            return await GetManyAsync(url, count, limit.Token);
        }
        catch (Exception) when (!cancellationToken.IsCancellationRequested)
        {
            return null;
        }
    }

    /// <summary>Formato da resposta: { "hourly": { "time": [...], "wave_height": [...], ... } }.</summary>
    private sealed record OpenMeteoResponse([property: JsonPropertyName("hourly")] Dictionary<string, JsonElement>? Hourly);

    /// <summary>Colunas da resposta "hourly": cada variável é uma lista alinhada com "time".</summary>
    private sealed class Hourly
    {
        private readonly Dictionary<string, JsonElement> _columns;

        public IReadOnlyList<DateTime> Times { get; }

        private Hourly(Dictionary<string, JsonElement> columns)
        {
            _columns = columns;
            Times = columns.TryGetValue("time", out var time)
                ? time.EnumerateArray()
                    .Select(t => DateTime.ParseExact(t.GetString()!, "yyyy-MM-dd'T'HH:mm", CultureInfo.InvariantCulture,
                        DateTimeStyles.AssumeUniversal | DateTimeStyles.AdjustToUniversal))
                    .ToList()
                : [];
        }

        public static Hourly From(OpenMeteoResponse? response) =>
            new(response?.Hourly ?? throw new InvalidOperationException("Resposta da Open-Meteo sem dados horários."));

        /// <summary>Valor da variável na posição i; null se a variável, a posição ou o valor não existirem.</summary>
        public double? Get(string variable, int i)
        {
            if (i < 0 || !_columns.TryGetValue(variable, out var column) || i >= column.GetArrayLength()) return null;
            var value = column[i];
            return value.ValueKind == JsonValueKind.Number ? value.GetDouble() : null;
        }
    }
}
