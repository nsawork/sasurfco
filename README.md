# Sá Surf Waves

[![CI](https://github.com/nsawork/sasurfco/actions/workflows/ci.yml/badge.svg)](https://github.com/nsawork/sasurfco/actions/workflows/ci.yml)

Plataforma web de previsão do mar, registro de sessões de surf e comunidade de surfistas
(o nome interno do código é **SurfCompany**).

Backend em **C# / .NET 10 (LTS)** com ASP.NET Core, Entity Framework Core e PostgreSQL.
Frontend em **React + TypeScript + Vite + Tailwind CSS**, com mapa em MapLibre GL.

> Projeto em desenvolvimento, construído por fases. Status atual: **Fase 4 concluída (sessões, feed e rede social)**.

## O que o app faz

- **Previsão do mar** por pico (Open-Meteo: ondas Météo-France MFWAM ~9 km + vento europeu ECMWF IFS): ondas, swell, vento classificado como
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
  SurfCompany.Infrastructure/  EF Core + PostgreSQL, migrations, integrações externas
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
| GET/PUT | `/api/me/profile` | logado*** | Ver/editar o próprio perfil |
| PUT | `/api/me/avatar` | logado*** | Trocar a foto (JPG/PNG/WEBP até 5 MB) |
| GET | `/api/me/data-summary` | logado | Quantas sessões, fotos e comentários a pessoa tem (antes de apagar a conta) |
| DELETE | `/api/me` | logado* | Apagar a conta e tudo o que a pessoa criou (pede a senha de novo) |
| GET | `/api/spots/{slug}/forecast?days=` | público | Previsão hora a hora (ondas, vento, maré, energia, tipo de vento) + cheias/secas |
| GET | `/api/spots/{slug}/forecast/history?days=` | público | Previsões passadas guardadas |
| GET | `/api/forecast/map?hours=` | público | Altura, direções e tipo de vento de todos os picos (mapa) |
| GET/PUT/DELETE | `/api/me/favorites[/{slug}]` | logado** | Picos favoritos |
| POST | `/api/sessions` | logado*** | Registrar sessão (multipart: dados + até 5 fotos) |
| GET/PUT/DELETE | `/api/sessions/{id}` | público / dono*** | Ver (privada só o dono) / editar / apagar |
| GET | `/api/sessions/{id}/sea-day` | público | O mar do dia da sessão, hora a hora |
| GET | `/api/profiles/{username}/sessions?cursor=` | público | Sessões de um surfista (paginação por marcador) |
| GET | `/api/profiles/{username}/stats` | público | Sessões, praias visitadas, seguidores, seguindo, amigos |
| GET | `/api/profiles/{username}/summary?year=` | público | Resumo do surfista (só sessões que quem vê pode ver) |
| GET | `/api/profiles/{username}/favorites` | público | Praias favoritas de um surfista |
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
| GET | `/api/me/notifications` · `/unread-count` | logado | Avisos (curtidas agrupadas) e contador de não lidos |
| POST | `/api/me/notifications/read-all` | logado | Marcar todos como lidos |
| GET | `/health` | público | Saúde da API e conexão com o banco |

\* com limite de tentativas por IP (política `auth`). \*\* com limite anti-spam por usuário (política `social`).
\*\*\* com limite de envios por usuário (política `uploads`). Todas as rotas também têm um limite geral por IP.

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

## Revisão de segurança (Fase 6)

Feita em 2026-12-19, rota por rota. O que foi conferido e o resultado:

| Item | Resultado |
|---|---|
| Pacotes com falha conhecida (`dotnet list package --vulnerable`, `npm audit`) | nenhum |
| Quem pode o quê (cada rota) | escrita sempre com login; dono conferido no serviço; privado responde 404 |
| Login (hash, bloqueio, JWT de 15 min, refresh em cookie `HttpOnly`/`Secure`/`SameSite=Strict`, chave ≥ 32 caracteres validada ao subir) | ok |
| Mensagens de erro | 500 genérico, detalhes só no log |
| Segredos no repositório e no histórico do git | nenhum (user-secrets / variáveis de ambiente) |
| `innerHTML` no front | só nos marcadores do mapa, com números e ícones fixos (nome do pico via `textContent`) |
| **Corrigido:** criar/editar sessão e trocar perfil/foto sem limite | nova política `uploads` (20/min por usuário): protege a cota do Cloudinary |
| **Corrigido:** rotas públicas sem limite | limite geral por IP (300/min) em toda a API |
| **Corrigido:** cabeçalhos de segurança | `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` e CSP `default-src 'none'` em toda resposta (inclusive erros) |
| Conta apagada | dados removidos numa transação; o access token já emitido vale no máximo os 15 min restantes |

**Para o deploy (Fase 7):** atrás de um proxy (Vercel/servidor), configurar `ForwardedHeaders` para os limites por IP
enxergarem o IP real do visitante (senão todos parecem o mesmo IP); cabeçalhos de segurança também no site (React),
via configuração da hospedagem.

**Decisão consciente:** o cadastro avisa "e-mail já cadastrado" (melhor para quem usa o app); o login e o "esqueci a senha"
não revelam quem tem conta.

## Desempenho (Fase 6)

| Medida | Antes | Depois |
|---|---|---|
| JavaScript baixado ao abrir o site (arquivo principal) | 1.515 kB | 275 kB |
| Primeira carga do mapa com a previsão vencida (27 picos) | ~29 s | ~8 s |

- **Telas sob demanda** (`React.lazy`): cada tela é um arquivo próprio, baixado ao abrir. O mapa (MapLibre, ~1,1 MB) só
  desce quando a pessoa abre o mapa; quem chega por um link de sessão, perfil ou login não baixa a biblioteca.
- **Previsão do mapa**: até 3 pontos buscados ao mesmo tempo (com 6, a Open-Meteo respondia 429 ou demorava),
  uma busca por ponto de previsão compartilhado e gravação em lote (uma consulta + um `SaveChanges`).
  O log mostra o tempo de busca e de gravação de cada atualização.

## Acessibilidade (Fase 6)

- Verificação própria em 13 telas (mapa, picos, ondas, feed, sessão, nova sessão, perfil, editar, resumo, avisos, fontes,
  entrar, cadastro): todo botão e link tem nome para leitor de tela, todo campo tem rótulo, toda imagem tem `alt`
  (decorativas com `alt=""`) e a página declara o idioma.
- Foco de teclado: contorno azul igual em todo o site, só ao navegar com Tab; campos de texto com borda azul no foco.
- Contraste: textos secundários com no mínimo 50% de opacidade sobre o fundo escuro (~5:1, acima do mínimo de 4,5:1).
- Animações respeitam "reduzir movimento" do sistema (anel do mapa, botão de avisos, transições).

## Segredos (nunca no repositório)

Em desenvolvimento ficam no **user-secrets** do .NET (fora da pasta do projeto):

```bash
dotnet user-secrets set "Jwt:SigningKey" "<64+ caracteres aleatórios>" --project src/SurfCompany.API
dotnet user-secrets set "Cloudinary:CloudName" "<cloud name>" --project src/SurfCompany.API
dotnet user-secrets set "Cloudinary:ApiKey" "<api key>" --project src/SurfCompany.API
dotnet user-secrets set "Cloudinary:ApiSecret" "<api secret>" --project src/SurfCompany.API
```

Em produção, as mesmas chaves vão em variáveis de ambiente (`Jwt__SigningKey`, `Cloudinary__ApiSecret`...).

E-mail em produção: o Render grátis bloqueia SMTP (portas 25, 465 e 587), então o "esqueci a senha" sai pela API do
**EmailJS** (HTTPS), que envia pelo Gmail do app. Variáveis: `EmailJs__ServiceId`, `EmailJs__TemplateId`,
`EmailJs__PublicKey` e `EmailJs__PrivateKey` (o modelo do EmailJS recebe `{{to_email}}` e `{{reset_link}}`).
Sem EmailJS, a API usa SMTP (`Smtp__*`) se estiver configurado.
Sem o Cloudinary configurado, o envio de foto responde 503 com uma mensagem clara; o resto funciona.
Em desenvolvimento, o link de "esqueci a senha" aparece no log da API (o envio de e-mail real entra no deploy).

Documentação interativa (Swagger UI) em `http://localhost:5220/swagger` no ambiente de desenvolvimento.

## Como rodar localmente (Windows, sem Docker)

Pré-requisitos: .NET SDK 10, PostgreSQL 17 (local, em localhost:5432), Node.js 20+.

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
criado pelas migrations no início e apagado no fim. A variável `SURFCOMPANY_TEST_DB` permite apontar para outro Postgres (CI).

Testes do site (React), com Vitest + Testing Library num navegador simulado (jsdom), fuso fixo em Brasília:

```bash
cd web
npm test
```

Cobrem as formatações (números, pontos cardeais, "há 12 min", "Amanhã às 07:00"), o calendário do resumo
(semana começando no domingo, dia no horário de Brasília), o botão de avisos (número, "99+", some sem login),
o login (erros em português) e o "apagar conta" (passos, senha, contagem de 5 s, sair da conta).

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
5. Resumo do surfista e notificações (com alerta do mar diário) ✅
6. Qualidade e segurança ✅ (apagar conta ✅, revisão de segurança ✅, desempenho ✅, testes do site ✅, acessibilidade ✅, CI ✅)
7. Deploy, CI/CD e documentação final
