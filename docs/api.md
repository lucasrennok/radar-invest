# Rotas da API

Base: `https://SEU_DOMINIO`. Corpo e respostas em JSON. Erros sempre no formato `{ "erro": "CODIGO", "mensagem": "texto para a pessoa" }`.
Rotas com 🔒 exigem `Authorization: Bearer <accessToken>`.

## Autenticação

| Método | Rota | Corpo | Resposta |
| --- | --- | --- | --- |
| POST | `/auth/register` | `{ nome, email, senha }` | 201 usuário |
| POST | `/auth/login` | `{ email, senha, dispositivo? }` | `{ accessToken, refreshToken, expiraEm }` |
| POST | `/auth/refresh` | `{ refreshToken }` | par novo (o antigo deixa de valer) |
| POST | `/auth/logout` 🔒 | `{ refreshToken }` | 204 |
| POST | `/auth/logout-all` 🔒 | – | 204, derruba todas as sessões |

## Conta

| Método | Rota | Observação |
| --- | --- | --- |
| GET | `/me` 🔒 | dados da conta |
| PATCH | `/me/preferences` 🔒 | `{ notificarPush?, notificarDesktop?, resumoDiario?, tema? }` |
| POST | `/me/password` 🔒 | `{ senhaAtual, novaSenha }`, derruba as outras sessões |
| GET | `/me/sessions` 🔒 | sessões abertas |
| GET | `/me/export` 🔒 | todos os dados (LGPD) |
| DELETE | `/me/data` 🔒 | `{ senha }`, apaga favoritos, carteira, alertas, notificações e preferências; mantém a conta |
| DELETE | `/me` 🔒 | `{ senha }`, apaga tudo |
| POST | `/devices` 🔒 | `{ plataforma: android\|ios\|desktop, pushToken?, nome? }` |
| DELETE | `/devices/:id` 🔒 | |

## Favoritos, alertas e notificações

| Método | Rota | Observação |
| --- | --- | --- |
| GET / POST | `/favorites` 🔒 | POST `{ ticker, tipo?, nota? }` (máx. 200) |
| PATCH / DELETE | `/favorites/:id` 🔒 | PATCH `{ nota }` |
| GET / POST | `/alerts` 🔒 | POST `{ ticker, condicao, valor, repetir? }` (máx. 100) |
| PATCH / DELETE | `/alerts/:id` 🔒 | PATCH `{ valor?, repetir?, ativo? }` |
| GET | `/notifications?page=1&apenasNaoLidas=true` 🔒 | `{ itens, total, naoLidas }` |
| POST | `/notifications/read` 🔒 | `{ ids? }` (sem ids = todas) |
| DELETE | `/notifications` 🔒 | limpa todas |

Condições de alerta: `preco_acima`, `preco_abaixo` (valor em R$), `variacao_dia_acima`, `variacao_dia_abaixo` (valor em %, ex.: `-5`). Um alerta sem `repetir` é desativado depois de disparar; com `repetir`, espera `ALERT_COOLDOWN_MINUTES` para disparar de novo.

## Carteira

| Método | Rota | Observação |
| --- | --- | --- |
| GET | `/portfolio` 🔒 | `{ posicoes, resumo }`: patrimônio, investido, resultado, variação do dia, alocação por tipo, renda mensal estimada, concentração |
| POST | `/portfolio` 🔒 | compra `{ ticker, tipo?, quantidade, preco, dividendYield? }`; se já existe, recalcula o preço médio (máx. 300 ativos) |
| PATCH | `/portfolio/:id` 🔒 | `{ quantidade?, precoMedio?, dividendYield?, vender? }`; vender tudo remove a posição (204) |
| DELETE | `/portfolio/:id` 🔒 | |

`dividendYield` é fração anual (0,12 = 12%). A carteira é só registro: nada é negociado.

## Mercado e notícias

| Método | Rota | Observação |
| --- | --- | --- |
| GET | `/market/quotes?tickers=PETR4,HGLG11` 🔒 | até 50 |
| GET | `/market/history/:ticker?range=1y` 🔒 | `1mo 3mo 6mo 1y 2y 5y` |
| GET | `/market/analysis/:ticker` 🔒 | cotação, fundamentos, resumo técnico e indicadores |
| GET | `/market/search?q=itau` 🔒 | |
| GET | `/market/indicators` 🔒 | Selic, CDI, IPCA 12m, dólar |
| GET | `/market/overview` 🔒 | índices, indicadores, maiores altas e baixas |
| GET | `/news?ticker=PETR4` 🔒 | `{ noticias, tendencias }` |

## Tempo real

1. `POST /ws/ticket` 🔒 → `{ ticket }` (vale 30 s, uso único)
2. Conecte em `wss://SEU_DOMINIO/ws?ticket=...`
3. Mensagens: `{ "tipo": "notificacao", "dados": { id, titulo, corpo, ticker, lida, criadaEm } }`. Envie `ping` para receber `pong`.

Códigos de fechamento: `4401` ticket inválido, `4001` sessão encerrada (logout em todos ou conta desativada).

## Administração (papel admin)

| Método | Rota |
| --- | --- |
| GET | `/admin/stats` |
| GET | `/admin/users?page=1` |
| PATCH | `/admin/users/:id` `{ desativado?, papel? }` |
| GET | `/admin/audit` |
| POST | `/admin/cache/clear` |

## Desenvolvimento

`GET /openapi.json`: especificação OpenAPI gerada das rotas (desligada em produção; `OPENAPI_ENABLED=true` liga). Usada pela análise dinâmica.

## Saúde

`GET /health` → `{ status: "ok", banco: "ok", fonte, versao }` ou 503.
