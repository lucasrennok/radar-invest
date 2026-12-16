# Segurança

## Resumo

| Camada | Proteção |
| --- | --- |
| Senhas | Argon2id (`@node-rs/argon2`), mínimo de 10 caracteres com letras e números; login com tempo constante (não revela se o e-mail existe) |
| Sessão | token de acesso JWT HS256 de 15 min (com `iss`/`aud`) + refresh token opaco de 30 dias, guardado **só como hash SHA-256**, com **rotação a cada uso** e **detecção de reuso** (se um token antigo aparece, todos os tokens daquele login são revogados) |
| Força bruta | limite por IP nas rotas de login (10/min), bloqueio da conta por 15 min após 5 erros, limite geral de 120 req/min |
| Dados sensíveis no banco | notas pessoais e tokens de push cifrados com **AES-256-GCM** (IV aleatório, autenticado); busca por token via HMAC com chave derivada |
| Isolamento | toda consulta filtra pelo `usuario_id` da sessão; testes garantem que um usuário não lê nem apaga dados de outro |
| Entrada | validação com zod em todas as rotas, limite de 256 KB por requisição, ids UUID validados, tickers por regex |
| Transporte | HTTPS obrigatório (Caddy + HSTS); os apps recusam servidor `http://` fora de localhost |
| Cabeçalhos | helmet (CSP `default-src 'none'`, nosniff, frame-ancestors none…), CORS liberado só para `app://radar` |
| Logs | senha, tokens e `Authorization` são ocultados; IP só como hash na auditoria |
| Auditoria | cadastro, login, falhas, troca de senha, exportação, exclusão e ações de admin ficam na tabela `auditoria` |
| Tempo real | WebSocket aberto com ticket de uso único (30 s), sem token na URL; máx. 10 conexões por usuário |
| Notícias | só links `http(s)` passam (bloqueia `javascript:`); o app abre links fora, no navegador |
| Retenção | rotina diária apaga notificações lidas com mais de 90 dias (não lidas: 180), sessões vencidas há 7 dias e auditoria com mais de 1 ano |
| LGPD | exportação de todos os dados em JSON e exclusão da conta com tudo em cascata |
| Container | usuário sem root, sistema de arquivos só leitura, `no-new-privileges`, `cap_drop: ALL`, banco sem porta exposta |

## App desktop (Electron)

- `contextIsolation`, `sandbox` e `nodeIntegration: false`: a tela não tem acesso ao Node; só à ponte mínima do `preload`.
- IPC só aceita chamadas da própria janela; a conexão em tempo real só vai para o servidor configurado.
- CSP sem scripts externos e sem `eval`; app servido por `app://radar` (não `file://`), com proteção contra `../`.
- Navegação para fora do app bloqueada; links externos abrem no navegador do sistema e só se forem `https`.
- Permissões do Chromium negadas (câmera, microfone, localização…), exceto notificação.
- Sessão salva com **`safeStorage`** (DPAPI no Windows, ligada ao usuário do Windows). Sem cifragem disponível, a sessão fica só na memória.
- **Electron fuses** no binário: sem `RunAsNode`, sem `NODE_OPTIONS`, sem `--inspect`, integridade do `asar` verificada, cookies cifrados.
- “Apagar dados e configurações do PC” remove sessão, config e cache do Chromium e reinicia.

## App do celular

- Tokens e servidor no **SecureStore** (Keychain/Keystore).
- `allowBackup: false` no Android (os dados do app não vão para backup do Google).
- Câmera e microfone bloqueados no manifesto.

## Testes de segurança

| Tipo | Onde | O que faz |
| --- | --- | --- |
| SAST (estática) | workflow **Segurança** (CodeQL, gitleaks, npm audit) | procura falhas no código, segredos no histórico e dependências vulneráveis |
| DAST (dinâmica) | workflow **DAST (ZAP)** | sobe a API de verdade e o OWASP ZAP ataca todas as rotas do `/openapi.json` autenticado como a conta de teste; relatório nos artefatos |
| Fuzzing | `apps/api/test/fuzz.test.ts` (roda no `npm test`) | manda SQL injection, XSS, path traversal, tipos errados, números gigantes e poluição de protótipo para **todas** as rotas e exige que nenhuma responda 500 nem vaze stack trace |
| Regressão | demais testes da API | autenticação, isolamento entre usuários, cifra no banco, limites |

Para rodar o ZAP no seu PC (com Docker Desktop), com a API rodando (`npm run dev:api`):

```bash
docker run --rm -t ghcr.io/zaproxy/zaproxy:stable zap-api-scan.py -t http://host.docker.internal:3333/openapi.json -f openapi
```

## Troca da chave de cifra

```bash
# 1. gere a chave nova
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
# 2. no .env: ENCRYPTION_KEY=<nova>  e  ENCRYPTION_KEY_PREVIOUS=<antiga>
docker compose up -d api                       # a API já lê dados das duas chaves
docker compose exec api node dist/db/rotacionarChave.js
# 3. tire ENCRYPTION_KEY_PREVIOUS do .env e: docker compose up -d api
```

## Dependências

`npm audit --omit=dev` (o que vai para produção): **0 vulnerabilidades**.
Os alertas restantes do `npm audit` completo estão só em ferramentas de build (`electron-builder` → `tar`, `glob`, `minimatch`), que não vão para o app nem para a API. Rode o workflow **Segurança** periodicamente e atualize o `electron-builder` quando sair versão corrigida.

## Reportar uma falha

Abra uma issue **sem detalhes técnicos** pedindo contato, ou fale direto com o autor.
