using Microsoft.AspNetCore.HttpOverrides;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using SurfCompany.API.Auth;
using SurfCompany.API.ErrorHandling;
using SurfCompany.Application;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Infrastructure;

// Números e datas sempre no formato padrão (ponto decimal), seja qual for o idioma do Windows do servidor:
// num Windows em português, o formulário com "1.5" viraria 15. Os textos para o usuário já são fixos em português.
CultureInfo.DefaultThreadCurrentCulture = CultureInfo.InvariantCulture;
CultureInfo.DefaultThreadCurrentUICulture = CultureInfo.InvariantCulture;

var builder = WebApplication.CreateBuilder(args);

// ---- Serviços (injeção de dependência) ----
// Enums viram texto no JSON ("terral" em vez de 0): mais fácil de ler no front e na documentação.
// Erros de validação em português, sem o nome técnico do campo.
builder.Services.AddControllers(PortugueseValidationMessages.Apply)
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter(JsonNamingPolicy.CamelCase)));
builder.Services.AddOpenApi();
builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<GlobalExceptionHandler>();

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration, builder.Environment);

builder.Services.AddJwtAuthentication();
builder.Services.AddScoped<ICurrentUser, CurrentUser>();
builder.Services.AddAppRateLimiting(builder.Configuration);

// CORS só para as origens listadas na configuração (nunca "*").
const string FrontendCors = "frontend";
var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];
builder.Services.AddCors(options => options.AddPolicy(FrontendCors, policy =>
    policy.WithOrigins(allowedOrigins).AllowAnyHeader().AllowAnyMethod().AllowCredentials()));

// Atrás de proxies (Vercel -> Render), o IP do visitante chega no cabeçalho X-Forwarded-For. Sem isto, os limites
// por IP veriam todo mundo como o mesmo IP (o do proxy). Só ligado em produção (ForwardedHeaders__Enabled=true);
// ForwardLimit = quantos proxies confiar (Vercel + entrada do Render = 2).
var forwardedHeaders = builder.Configuration.GetValue("ForwardedHeaders:Enabled", false);
if (forwardedHeaders)
{
    builder.Services.Configure<ForwardedHeadersOptions>(options =>
    {
        options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
        options.ForwardLimit = builder.Configuration.GetValue("ForwardedHeaders:ForwardLimit", 2);
        // Os endereços dos proxies do Render e da Vercel mudam; por isso não dá para listar quais são confiáveis.
        options.KnownIPNetworks.Clear();
        options.KnownProxies.Clear();
    });
}

var app = builder.Build();

// Em produção o banco é atualizado (migrations) ao subir a API (Database__MigrateOnStartup=true).
if (app.Configuration.GetValue("Database:MigrateOnStartup", false))
    await app.Services.MigrateDatabaseAsync();


// ---- Pipeline HTTP (a ordem importa, como os middlewares do Express) ----
if (forwardedHeaders) app.UseForwardedHeaders(); // primeiro de tudo: o resto já enxerga o IP e o https reais

// Cabeçalhos de segurança em toda resposta:
// - nosniff: o navegador não "adivinha" o tipo do arquivo (um texto não vira script);
// - DENY / frame-ancestors: a API não pode ser aberta dentro de um <iframe> de outro site (clickjacking);
// - no-referrer: o endereço da página não vaza para outros sites;
// - CSP "default-src 'none'": a API só devolve dados, então nada de scripts, estilos ou imagens rodando a partir dela
//   (o Swagger, que é uma página, fica de fora; ele só existe no ambiente de desenvolvimento).
// Gravados no último instante (OnStarting): o tratador de erros limpa os cabeçalhos ao montar uma resposta de erro.
app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        var headers = context.Response.Headers;
        headers.XContentTypeOptions = "nosniff";
        headers.XFrameOptions = "DENY";
        headers["Referrer-Policy"] = "no-referrer";
        headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()";
        if (!context.Request.Path.StartsWithSegments("/swagger"))
            headers.ContentSecurityPolicy = "default-src 'none'; frame-ancestors 'none'";
        return Task.CompletedTask;
    });
    await next();
});

app.UseExceptionHandler();


if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
    app.UseSwaggerUI(options => options.SwaggerEndpoint("/openapi/v1.json", "SurfCompany API v1"));
}
else
{
    app.UseHsts();
    app.UseHttpsRedirection();
}

app.UseCors(FrontendCors);
// Autenticação antes do limitador: assim a política "social" sabe QUEM é o usuário e conta por pessoa.
app.UseAuthentication();
app.UseRateLimiter();
app.UseAuthorization();

app.MapControllers();
app.MapHealthChecks("/health");
// Ping do "mantenha acordada" (GitHub Actions a cada 10 min): responde sem tocar no banco,
// para a API não dormir no Render e o Neon continuar dormindo quando ninguém usa.
app.MapGet("/ping", () => Results.Text("pong"));

app.Run();

// Torna a classe Program visível para os testes de integração (WebApplicationFactory).
public partial class Program;
