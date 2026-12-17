using System.Text.Json;
using System.Text.Json.Serialization;

namespace SurfCompany.Tests.Integration;

/// <summary>Mesmas regras de JSON da API (camelCase e enums como texto, ex.: "terral").</summary>
public static class ApiJson
{
    public static readonly JsonSerializerOptions Options = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter(JsonNamingPolicy.CamelCase) }
    };
}
