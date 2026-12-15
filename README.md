# SurfCompany

Plataforma web de previsão do mar, registro de sessões de surf e comunidade de surfistas.

Backend em **C# / .NET 10 (LTS)** com ASP.NET Core, Entity Framework Core e SQL Server.
Frontend em **React + TypeScript + Vite + Tailwind CSS**, com mapa em MapLibre GL.

> Projeto em desenvolvimento, construído por fases. Status atual: **Fase 1 (estrutura + primeira API com banco)**.

## Arquitetura

Monólito modular em camadas. Cada camada é organizada por módulo (`Spots/`, e nas próximas fases `Users/`, `Sessions/`, `Feed/`...).
Módulo novo = pasta nova em cada camada + uma linha de registro, sem mexer nos módulos existentes.

```
src/
  SurfCompany.Domain/          entidades e regras de negócio (não depende de nada)
  SurfCompany.Application/     casos de uso, DTOs, interfaces (ex.: IAppDbContext)
  SurfCompany.Infrastructure/  EF Core + SQL Server, migrations, integrações externas
  SurfCompany.API/             controllers, tratamento global de erros, CORS, OpenAPI
tests/
  SurfCompany.Tests/           xUnit: testes de unidade e de integração (API completa + banco real)
web/                           front-end React (features/ espelha os módulos do backend)
```

Dependências entre camadas: `API → Application + Infrastructure`, `Infrastructure → Application → Domain`.

## Endpoints (Fase 1)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/api/spots` | Lista os picos de surf |
| GET | `/api/spots/{slug}` | Detalhes de um pico (404 em ProblemDetails se não existir) |
| GET | `/health` | Saúde da API e conexão com o banco |

Documentação interativa (Swagger UI) em `http://localhost:5220/swagger` no ambiente de desenvolvimento.

## Como rodar localmente (Windows, sem Docker)

Pré-requisitos: .NET SDK 10, SQL Server Express LocalDB, Node.js 20+.

```bash
# 1. Ferramentas e banco
dotnet tool restore
dotnet ef database update -p src/SurfCompany.Infrastructure -s src/SurfCompany.API

# 2. API (http://localhost:5220)
dotnet run --project src/SurfCompany.API --launch-profile http

# 3. Front (http://localhost:5173), em outro terminal
cd web
npm install
npm run dev
```

O Vite repassa `/api` para a API (proxy), então o front sempre chama o mesmo domínio.

## Testes

```bash
dotnet test
```

Os testes de integração sobem a API inteira com `WebApplicationFactory` e usam um banco próprio (`SurfCompany_Tests`),
criado pelas migrations no início e apagado no fim. A variável `SURFCOMPANY_TEST_DB` permite apontar para outro SQL Server (CI).

## Decisões técnicas

- **.NET 10 LTS** (suporte longo) em vez do .NET 11 (suporte curto). Versões dos pacotes centralizadas em `Directory.Packages.props`.
- **Controllers** em vez de Minimal APIs: padrão mais comum em projetos corporativos.
- **Sem Repository Pattern genérico**: a Application usa `IAppDbContext` (DbSet do EF Core já é um repositório). Abstrações só onde trocam algo real (provedor de previsão, armazenamento de fotos).
- **Erros em ProblemDetails (RFC 9457)**; erros inesperados viram 500 genérico, detalhes só no log.
- **CORS restrito** às origens configuradas.
- **Mapa**: imagens de satélite Esri World Imagery com atribuição. Antes do deploy, revisar os termos de uso das imagens.

## Roadmap

1. Estrutura + primeira API com banco ✅
2. Autenticação (Identity + JWT + refresh token) e perfil do usuário
3. Previsão do mar (Open-Meteo Marine), favoritos e histórico
4. Sessões de surf, fotos (Cloudinary), feed, curtidas e comentários
5. Dashboard e notificações
6. Qualidade e segurança
7. Deploy, CI/CD e documentação final
