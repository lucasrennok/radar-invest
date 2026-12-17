# Plano de deploy

## Visão geral

| Peça | Onde roda | Custo |
| --- | --- | --- |
| API + PostgreSQL + Caddy | 1 servidor Linux com Docker (Oracle Cloud Always Free, ou qualquer VPS) | grátis (Oracle) |
| Domínio | DuckDNS (grátis) ou domínio próprio (~R$ 40/ano no registro.br) | 0 a R$ 40/ano |
| HTTPS | Caddy + Let's Encrypt, automático | grátis |
| Cotações | brapi.dev (plano gratuito com token) | grátis |
| Indicadores | API do Banco Central (SGS) | grátis |
| Push no celular | Expo Push Service | grátis |
| Instalador Windows | GitHub Actions `windows-latest` | grátis em repositório público; minutos inclusos no privado |
| App Android | EAS Build (fila gratuita) | grátis |

## 1. Servidor

1. Crie uma VM Ubuntu (na Oracle: shape Ampere A1, 2 OCPU / 12 GB já sobra).
2. Libere as portas **80 e 443** (na Oracle: Security List da VCN **e** o firewall da VM).
3. Instale Docker:
   ```bash
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER   # saia e entre de novo
   ```
4. Aponte o domínio para o IP público da VM (registro A).

## 2. Primeira subida

```bash
git clone https://github.com/lucasrennok/radar-invest.git ~/radar-invest
cd ~/radar-invest
cp .env.example .env
docker run --rm node:22-alpine node -e "const c=require('crypto');console.log('JWT_SECRET='+c.randomBytes(48).toString('base64url'));console.log('ENCRYPTION_KEY='+c.randomBytes(32).toString('base64'))"
nano .env        # DOMINIO, POSTGRES_PASSWORD, JWT_SECRET, ENCRYPTION_KEY, BRAPI_TOKEN, CONTATO_PRIVACIDADE
chmod 600 .env
docker compose up -d --build
docker compose logs -f api      # espere "Server listening"
curl https://SEU_DOMINIO/health
```

Pronto: `https://SEU_DOMINIO` abre a **versão web** e o mesmo domínio atende a API (o Caddy separa: `/`, `/index.html`, `/icon.png` e `/assets/*` são o site, o resto vai para a API).

As migrações do banco rodam sozinhas quando a API sobe. **O primeiro cadastro vira administrador.** Depois de criar sua conta, se não quiser cadastro aberto, use `REGISTRATION_OPEN=false` e `docker compose up -d api`.

## 3. Atualizações

**Pelo GitHub (recomendado):** Actions → **Deploy API** → Run workflow → digite `DEPLOY`.
O workflow roda os testes, faz backup, sobe a versão nova e **volta sozinho para a anterior** se o `/health` não responder em 60 s.

Secrets necessários (Settings → Secrets and variables → Actions):

| Secret | Valor |
| --- | --- |
| `DEPLOY_HOST` | IP ou domínio do servidor |
| `DEPLOY_USER` | usuário SSH (ex.: `ubuntu`) |
| `DEPLOY_SSH_KEY` | chave privada **só para deploy** (`ssh-keygen -t ed25519 -f deploy_key`) |
| `DEPLOY_KNOWN_HOSTS` | saída de `ssh-keyscan SEU_HOST` |

Crie também o environment `producao` (Settings → Environments) e marque **Required reviewers** para exigir sua aprovação em cada deploy.

**Manual, no servidor:**

```bash
cd ~/radar-invest && git pull
docker compose run --rm backup sh /backup.sh
docker compose up -d --build api caddy
```

## 4. Instalador do Windows (.exe)

- GitHub: Actions → **Desktop (.exe)** → informe a versão → o `.exe` e o `SHA256SUMS.txt` ficam no Release em rascunho.
- Local (no Windows): `npm ci && npm run build -w packages/shared && npm run dist:win -w apps/desktop`.

Sem certificado de assinatura, o Windows mostra o aviso do SmartScreen (“editor desconhecido”): clique em *Mais informações → Executar assim mesmo*. Para tirar o aviso, compre um certificado de assinatura de código e cadastre `WIN_CSC_LINK` (pfx em base64) e `WIN_CSC_KEY_PASSWORD`.

No primeiro uso, em **⚙️ Servidor** na tela de login, coloque `https://SEU_DOMINIO`.

## 5. App do celular

1. Crie conta em [expo.dev](https://expo.dev) e rode `cd apps/mobile && npx eas init` (preenche o `projectId`).
2. Troque `extra.apiUrl` no `app.json` pelo seu domínio.
3. Android: `npx eas build -p android --profile preview` gera um **APK** para instalar direto. Para a Play Store use `--profile production`.
4. Pelo GitHub: crie o secret `EXPO_TOKEN` e use Actions → **Mobile (EAS)**.

> Push só funciona em celular de verdade com build próprio (APK/AAB). No Expo Go e no emulador o app funciona, mas sem push.

## Testar o celular fora da sua rede

O app do celular fala com a API pela internet, então ele funciona em qualquer lugar **desde que a API esteja acessível**:

| Situação | Endereço no app (⚙️ Servidor) |
| --- | --- |
| Celular no mesmo Wi-Fi do PC | `http://192.168.x.x:3333` (IP do PC: `ipconfig`). Na primeira vez, o Windows pede para liberar o Node no firewall: libere em **redes privadas** |
| Fora de casa, só para testar, sem servidor | túnel grátis da Cloudflare: `winget install Cloudflare.cloudflared` e depois `cloudflared tunnel --url http://127.0.0.1:3333`. Ele mostra um `https://xxxx.trycloudflare.com`: use esse endereço. Funciona enquanto o comando estiver aberto e o endereço muda a cada vez |
| Definitivo | o servidor de produção (seções 1 e 2), com o seu domínio em HTTPS |

O `npx expo start --tunnel` só leva o **código do app** até o celular; a API continua precisando de um dos caminhos acima.

## 6. Checklist antes de abrir para outras pessoas

- [ ] `.env` com segredos gerados (nunca os de exemplo) e `chmod 600`
- [ ] HTTPS funcionando (`curl -I https://SEU_DOMINIO/health`)
- [ ] Porta 5432 **fechada** para a internet (o compose não publica o banco)
- [ ] Backup diário rodando (`ls backups/`) e uma restauração testada (veja contingencia.md)
- [ ] Cópia do `.env` guardada fora do servidor (gerenciador de senhas)
- [ ] `REGISTRATION_OPEN` decidido
- [ ] Monitor de uptime apontando para `/health` (ex.: UptimeRobot grátis, a cada 5 min)
