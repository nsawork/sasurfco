# SaSurf Co.

Plataforma web de previsão do mar, registro de sessões de surf e comunidade de surfistas
(o nome interno do código é **SurfCompany**).

Backend em **C# / .NET 10 (LTS)** com ASP.NET Core, Entity Framework Core e SQL Server.
Frontend em **React + TypeScript + Vite + Tailwind CSS**, com mapa em MapLibre GL.

> Projeto em desenvolvimento, construído por fases. Status atual: **Fase 4 concluída (sessões, feed e rede social)**.

## O que o app faz

- **Previsão do mar** por pico (Open-Meteo: NOAA GFS Wave + vento GFS): ondas, swell, vento classificado como
  **terral / cruzado / maral** conforme a orientação da praia, **maré estimada** (cheias e secas calculadas no
  backend) e **energia das ondas** em J/m² (E = ρ·g·Hs²/16). Mapa de satélite, página de 7 dias, favoritos.
- **Sessões de surf**: pico, horário, duração, legenda, até 5 fotos (Cloudinary) e as condições do mar daquela
  hora copiadas da previsão. Pública ou "só eu".
- **Feed** com abas **Explore** (todas as públicas) e **Seguindo**, curtidas, comentários, denúncias e
  **nota dos "juízes"**: quem vê a sessão dá de 0 a 10 (uma casa decimal) e o app mostra a média com duas casas.
- **Rede social**: seguir e amizade (pedido → aceitar; amigos passam a se seguir).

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
| GET | `/api/spots/{slug}/forecast?days=` | público | Previsão hora a hora (ondas, vento, maré, energia, tipo de vento) + cheias/secas |
| GET | `/api/spots/{slug}/forecast/history?days=` | público | Previsões passadas guardadas |
| GET | `/api/forecast/map?hours=` | público | Altura, direções e tipo de vento de todos os picos (mapa) |
| GET/PUT/DELETE | `/api/me/favorites[/{slug}]` | logado | Picos favoritos |
| POST | `/api/sessions` | logado** | Registrar sessão (multipart: dados + até 5 fotos) |
| GET/PUT/DELETE | `/api/sessions/{id}` | público / dono | Ver (privada só o dono) / editar / apagar |
| GET | `/api/profiles/{username}/sessions?cursor=` | público | Sessões de um surfista (paginação por marcador) |
| GET | `/api/profiles/{username}/stats` | público | Sessões, praias visitadas, seguidores, seguindo, amigos |
| GET | `/api/feed?tab=explore\|following&cursor=` | público / logado | Feed (Seguindo exige login) |
| PUT/DELETE | `/api/sessions/{id}/like` | logado** | Curtir / descurtir (1 por pessoa) |
| GET/POST | `/api/sessions/{id}/comments` | público / logado** | Comentários (com nota opcional) |
| PUT/DELETE | `/api/comments/{id}` | autor / autor ou dono da sessão | Editar / apagar comentário |
| PUT/DELETE | `/api/sessions/{id}/score` | logado** | Nota de juiz 0–10 (o dono não vota) |
| POST | `/api/reports` | logado** | Denunciar sessão ou comentário |
| GET | `/api/users/{username}/relationship` | público | Seguir/amizade entre mim e a pessoa |
| PUT/DELETE | `/api/users/{username}/follow` | logado** | Seguir / deixar de seguir |
| POST / DELETE | `/api/users/{username}/friend-request` · `/friend` | logado** | Pedir amizade / desfazer, cancelar ou recusar |
| GET | `/api/me/friend-requests` | logado | Pedidos de amizade recebidos |
| POST | `/api/friend-requests/{id}/accept\|decline` | quem recebeu** | Aceitar / recusar |
| GET | `/health` | público | Saúde da API e conexão com o banco |

\* com limite de tentativas por IP. \*\* com limite anti-spam por usuário (política `social`).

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

## Segurança das sessões e da parte social

- **Propriedade conferida no servidor**: editar/apagar sessão só o dono (403 para os outros); sessão privada de
  outra pessoa responde 404 (nem revela que existe); comentário: autor edita, autor ou dono da sessão apaga.
- **Duplicidade impossível**: índices únicos no banco para curtida, nota, seguir, amizade e denúncia
  (`(SessaoId, UsuarioId)` etc.); pedidos repetidos ao mesmo tempo não criam linhas a mais.
- **Anti-spam**: política de rate limit `social` por usuário (id do token) nas ações sociais.
- **Fotos**: até 5 por sessão, validadas pelos bytes antes de qualquer envio; se algo falhar no meio, as que já
  subiram são apagadas; apagar a sessão apaga as fotos do Cloudinary.
- **Privacidade de localização**: a sessão guarda só o pico público, nunca a posição do usuário.
- **XSS**: textos (legenda, comentários) são guardados como texto puro e o React sempre escapa ao exibir.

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
- **Previsão desacoplada** (`IForecastProvider`) com cache no banco (1 h), resiliência no HttpClient e dados antigos
  marcados como desatualizados se o provedor cair. Uso gratuito da Open-Meteo é não comercial.
- **Maré e energia calculadas no backend** (`TideAnalyzer`, `WaveEnergy`, `WindRelation`): funções puras, testadas.
- **Feed sem tabela de posts**: é uma consulta sobre as sessões públicas (regra do projeto: não duplicar dados).
- **Paginação por marcador**: cada sessão tem um número sequencial gerado pelo banco; a próxima página é
  "número menor que X". Não repete nem pula itens quando chegam posts novos (ao contrário de página 1, 2, 3).
- **Condições copiadas na sessão** (owned type do EF): a previsão guardada muda com o tempo; a sessão precisa
  lembrar como o mar estava.
- **Cultura invariante** na API: números de formulário sempre com ponto decimal, seja qual for o idioma do servidor.

## Roadmap

1. Estrutura + primeira API com banco ✅
2. Autenticação (Identity + JWT + refresh token) e perfil do usuário ✅
3. Previsão do mar (Open-Meteo Marine), maré, energia, favoritos e histórico ✅
4. Sessões de surf, fotos (Cloudinary), feed Explore/Seguindo, curtidas, comentários, nota dos juízes, seguir e amizade ✅
5. Dashboard e notificações
6. Qualidade e segurança
7. Deploy, CI/CD e documentação final
