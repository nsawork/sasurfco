# SurfCompany

Plataforma web de previsão do mar, registro de sessões de surf e comunidade de surfistas.

Backend em **C# / .NET 10 (LTS)** com ASP.NET Core, Entity Framework Core e SQL Server.
Frontend em **React + TypeScript + Vite + Tailwind CSS**, com mapa em MapLibre GL.

> Projeto em desenvolvimento, construído por fases. Status atual: **Fase 2 (autenticação + perfil)**.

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

## Endpoints

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/api/spots` | público | Lista os picos de surf |
| GET | `/api/spots/{slug}` | público | Detalhes de um pico (404 em ProblemDetails se não existir) |
| POST | `/api/auth/register` | público* | Cria conta e já entra |
| POST | `/api/auth/login` | público* | Entra com e-mail e senha |
| POST | `/api/auth/refresh` | cookie | Renova o access token (gira o refresh token) |
| POST | `/api/auth/logout` | cookie | Encerra a sessão |
| GET | `/api/auth/me` | logado | Dados de quem está logado |
| POST | `/api/auth/forgot-password` | público* | Envia link de redefinição (responde 202 sempre) |
| POST | `/api/auth/reset-password` | público* | Define nova senha com o token do link |
| GET | `/api/profiles/{username}` | público | Perfil público (sem e-mail) |
| GET/PUT | `/api/me/profile` | logado | Ver/editar o próprio perfil |
| PUT | `/api/me/avatar` | logado | Trocar a foto (JPG/PNG/WEBP até 5 MB) |
| GET | `/health` | público | Saúde da API e conexão com o banco |

\* com limite de tentativas por IP.

## Segurança da autenticação

- **Senhas**: ASP.NET Core Identity (hash PBKDF2 com salt). Mínimo de 8 caracteres com número; conta bloqueada por 15 min após 5 erros.
- **Access token**: JWT HMAC-SHA256 de 15 minutos, guardado só na memória do front (nunca em localStorage).
- **Refresh token**: 512 bits aleatórios em cookie `HttpOnly; Secure; SameSite=Strict; Path=/api/auth`.
  No banco fica apenas o hash SHA-256. A cada uso o token é trocado (rotação); reapresentar um token já trocado
  revoga todos os tokens daquele login (detecção de roubo). Trocar a senha encerra todas as sessões.
- **CSRF**: o cookie é `SameSite=Strict` e o front fica no mesmo domínio da API (proxy), então outros sites não conseguem usá-lo.
- **Enumeração de contas**: login errado tem a mesma mensagem para e-mail inexistente e senha errada; "esqueci a senha" responde igual para qualquer e-mail.
- **Propriedade**: rotas `/api/me/*` usam o id do token, nunca um id enviado pelo cliente.
- **Upload**: o formato da imagem é verificado pelos bytes do arquivo (não pela extensão); o Cloudinary regrava a imagem, descartando metadados como GPS.
- **Dependências**: auditoria do NuGet ativa e tratando vulnerabilidades como erro de build.

## Segredos (nunca no repositório)

Em desenvolvimento ficam no **user-secrets** do .NET (fora da pasta do projeto):

```bash
dotnet user-secrets set "Jwt:SigningKey" "<64+ caracteres aleatórios>" --project src/SurfCompany.API
dotnet user-secrets set "Cloudinary:CloudName" "<cloud name>" --project src/SurfCompany.API
dotnet user-secrets set "Cloudinary:ApiKey" "<api key>" --project src/SurfCompany.API
dotnet user-secrets set "Cloudinary:ApiSecret" "<api secret>" --project src/SurfCompany.API
```

Em produção, as mesmas chaves vão em variáveis de ambiente (`Jwt__SigningKey`, `Cloudinary__ApiSecret`...).
Sem o Cloudinary configurado, o envio de foto responde 503 com uma mensagem clara; o resto funciona.
Em desenvolvimento, o link de "esqueci a senha" aparece no log da API (o envio de e-mail real entra no deploy).

Documentação interativa (Swagger UI) em `http://localhost:5220/swagger` no ambiente de desenvolvimento.

## Como rodar localmente (Windows, sem Docker)

Pré-requisitos: .NET SDK 10, SQL Server Express LocalDB, Node.js 20+.

```bash
# 1. Ferramentas, chave do JWT (ver "Segredos") e banco
dotnet tool restore
dotnet user-secrets set "Jwt:SigningKey" "<64+ caracteres aleatórios>" --project src/SurfCompany.API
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
2. Autenticação (Identity + JWT + refresh token) e perfil do usuário ✅
3. Previsão do mar (Open-Meteo Marine), favoritos e histórico
4. Sessões de surf, fotos (Cloudinary), feed, curtidas e comentários
5. Dashboard e notificações
6. Qualidade e segurança
7. Deploy, CI/CD e documentação final
