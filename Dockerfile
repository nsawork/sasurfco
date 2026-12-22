# Imagem da API para produção (Render, serviço Docker grátis). Montada em duas etapas:
# 1) com o SDK do .NET, compila e publica; 2) só com o runtime (imagem menor e sem ferramentas de compilação).
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
# O global.json fica de fora: ele fixa a versão exata do SDK do PC, e a imagem traz a versão 10.0 mais recente.
COPY Directory.Build.props Directory.Packages.props ./
COPY src/ src/
RUN dotnet publish src/SurfCompany.API/SurfCompany.API.csproj --configuration Release --output /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
# Roda com um usuário sem privilégios (já existe na imagem oficial), nunca como administrador.
USER $APP_UID
# No Render, a variável PORT do serviço deve ser 8080 (a porta em que a API escuta).
ENV ASPNETCORE_HTTP_PORTS=8080
EXPOSE 8080
ENTRYPOINT ["dotnet", "SurfCompany.API.dll"]
