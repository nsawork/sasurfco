using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using SurfCompany.Application.Auth;

namespace SurfCompany.Tests.Integration;

public sealed record TestUser(string Email, string Password, string Username, string AccessToken, string RefreshToken);

public static class AuthTestHelpers
{
    public const string DefaultPassword = "Onda2026forte";
    private const string CookieName = "sc_refresh";

    /// <summary>Cria uma conta com e-mail e @ únicos e devolve os tokens.</summary>
    public static async Task<TestUser> RegisterUserAsync(this HttpClient client, string password = DefaultPassword)
    {
        var id = Guid.NewGuid().ToString("N")[..12];
        var request = new RegisterRequest($"surfista{id}@teste.dev", password, $"surf_{id}", $"Surfista {id}");

        var response = await client.PostAsJsonAsync("/api/auth/register", request);
        Assert.Equal(HttpStatusCode.Created, response.StatusCode);

        var body = await response.Content.ReadFromJsonAsync<AuthResponse>();
        return new TestUser(request.Email, password, request.Username, body!.AccessToken, GetRefreshCookie(response)!);
    }

    public static string? GetRefreshCookie(HttpResponseMessage response) =>
        GetSetCookieHeader(response)?.Split(';')[0][(CookieName.Length + 1)..] is { Length: > 0 } value ? value : null;

    public static string? GetSetCookieHeader(HttpResponseMessage response) =>
        response.Headers.TryGetValues("Set-Cookie", out var values)
            ? values.FirstOrDefault(v => v.StartsWith(CookieName + "=", StringComparison.Ordinal))
            : null;

    public static Task<HttpResponseMessage> PostWithRefreshCookieAsync(this HttpClient client, string url, string refreshToken)
    {
        var request = new HttpRequestMessage(HttpMethod.Post, url);
        request.Headers.Add("Cookie", $"{CookieName}={refreshToken}");
        return client.SendAsync(request);
    }

    public static HttpClient Authenticated(this HttpClient client, string accessToken)
    {
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", accessToken);
        return client;
    }
}
