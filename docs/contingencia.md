# Plano de contingência

Metas: **RPO de 24 h** (perda máxima de dados = 1 dia, pelo backup diário) e **RTO de 1 h** (tempo para voltar ao ar num servidor novo).

## Monitoramento

| O quê | Como |
| --- | --- |
| API no ar | UptimeRobot (ou similar) em `https://SEU_DOMINIO/health` a cada 5 min, alerta por e-mail/Telegram |
| Banco | o `/health` responde 503 se o banco não responder |
| Erros | `docker compose logs --since 1h api \| grep '"level":50'` |
| Alertas disparando | log `alertas disparados`; painel de admin mostra alertas ativos e conexões |
| Disco | `df -h` (backups e Postgres crescem) |

## Cenários

### 1. Fonte de cotações fora (brapi) ou limite estourado
**Sintoma:** cotações velhas, erros 503 em `/market/*`.
**Impacto:** a API serve o último valor bom do cache; alertas param de disparar até a fonte voltar.
1. Veja o status em brapi.dev e o log `HTTP 429`/`5xx`.
2. Se for limite: aumente `ALERT_INTERVAL_SECONDS` (ex.: 300) e reinicie a API.
3. Se for queda longa: nada a fazer além de esperar; para demonstração use `MARKET_PROVIDER=mock`.
4. Plano B de código: implementar outra `FonteMercado` (ex.: Yahoo Finance) — só um arquivo em `apps/api/src/market/`.

### 2. Banco Central fora
Indicadores servem o último valor do cache (6 h). As calculadoras usam valores de referência se não houver nenhum. Sem ação.

### 3. API caiu / servidor travou
1. `docker compose ps` e `docker compose logs --tail 200 api`.
2. `docker compose restart api`. Os containers têm `restart: unless-stopped`, então também voltam sozinhos após reboot.
3. Se o deploy novo quebrou: **rollback** (abaixo).

### 4. Deploy quebrou
O workflow já volta sozinho se o `/health` falhar. Manual:
```bash
cd ~/radar-invest
git log --oneline -5
git checkout --detach <commit-anterior>
docker compose up -d --build api caddy
```
Se a versão nova tinha migração de banco que quebrou a antiga, restaure o backup feito antes do deploy (cenário 6).

### 5. Servidor perdido (conta encerrada, disco corrompido)
1. Suba um servidor novo (deploy.md, passos 1 e 2) com o **mesmo `.env`** guardado no gerenciador de senhas.
2. Copie o último backup para `backups/` e restaure (cenário 6).
3. Aponte o domínio para o IP novo. Os apps voltam sozinhos (o endereço é o mesmo).

> Guarde os backups **fora do servidor** também: um `rclone copy backups/ drive:radar-backups` diário no cron resolve (Google Drive/OneDrive grátis).

### 6. Restaurar backup
```bash
docker compose stop api
sh deploy/restaurar.sh backups/radar-AAAAMMDD-HHMMSS.sql.gz
docker compose start api
```
Teste isso pelo menos uma vez antes de precisar.

### 7. Vazamento de segredo
| Vazou | Faça |
| --- | --- |
| `JWT_SECRET` | gere outro e reinicie a API. Todos os logins expiram em até 15 min e as pessoas entram de novo. Os refresh tokens continuam válidos (são opacos, guardados com hash), então se suspeitar de roubo de sessão rode também `UPDATE refresh_tokens SET revogado_em = now() WHERE revogado_em IS NULL;` |
| `ENCRYPTION_KEY` | troca de chave sem perder dados: veja [seguranca.md](seguranca.md#troca-da-chave-de-cifra) |
| `POSTGRES_PASSWORD` | `docker compose exec db psql -U radar -c "ALTER USER radar PASSWORD '...'"`, atualize o `.env` e `docker compose up -d` |
| `BRAPI_TOKEN` / `EXPO_ACCESS_TOKEN` | revogue no site do serviço e gere outro |
| Chave SSH de deploy | remova do `~/.ssh/authorized_keys` do servidor e gere outra |

### 8. Conta de usuário invadida
Admin → desativar a conta (derruba todas as sessões na hora). A pessoa troca a senha e o admin reativa.

### 9. Ataque de força bruta / abuso
Já existe: limite de 10 tentativas por minuto por IP nas rotas de login, bloqueio de 15 min após 5 senhas erradas e limite geral de 120 req/min. Se precisar, baixe `AUTH_RATE_LIMIT`, feche o cadastro (`REGISTRATION_OPEN=false`) ou bloqueie IPs no firewall da VM.

### 10. Push não chega no celular
1. Ajustes → “Ativar notificações neste celular”.
2. Veja o status em status.expo.dev.
3. O desktop continua recebendo pelo WebSocket; as notificações também ficam salvas na aba Avisos.

## Contatos e acessos (preencha)

| Item | Onde está |
| --- | --- |
| `.env` de produção | gerenciador de senhas |
| Acesso ao provedor do servidor | |
| Acesso ao domínio/DNS | |
| Conta Expo | |
| Conta brapi | |
