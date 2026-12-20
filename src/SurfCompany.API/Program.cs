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

var app = builder.Build();

// ---- Pipeline HTTP (a ordem importa, como os middlewares do Express) ----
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

app.Run();

// Torna a classe Program visível para os testes de integração (WebApplicationFactory).
public partial class Program;
