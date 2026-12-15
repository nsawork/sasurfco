using SurfCompany.API.Auth;
using SurfCompany.API.ErrorHandling;
using SurfCompany.Application;
using SurfCompany.Application.Common.Interfaces;
using SurfCompany.Infrastructure;

var builder = WebApplication.CreateBuilder(args);

// ---- Serviços (injeção de dependência) ----
builder.Services.AddControllers();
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
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllers();
app.MapHealthChecks("/health");

app.Run();

// Torna a classe Program visível para os testes de integração (WebApplicationFactory).
public partial class Program;
