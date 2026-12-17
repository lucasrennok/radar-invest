# 📡 Radar Invest

Plataforma de **métricas de investimentos** para várias pessoas, cada uma com sua conta: acompanha ações e FIIs, calcula renda fixa e variável, mostra indicadores técnicos e fundamentalistas, junta notícias com termômetro de sentimento e **avisa de quedas e altas** no computador e no celular ao mesmo tempo.

> Ferramenta de análise e estudo. **Não executa investimentos** e não é recomendação de compra ou venda.

| App desktop (Windows) | API | App celular |
| --- | --- | --- |
| Electron + React, instalador `.exe` | Fastify + PostgreSQL | Expo (Android e iOS) |

## O que tem

- **Contas** com login principal, sessão renovada sozinha e “sair de todos os aparelhos”
- **Carteira**: registre compras e vendas e veja patrimônio, resultado por ativo, variação do dia em R$, alocação por tipo, aviso de concentração e renda mensal estimada
- **Favoritos** de ações, FIIs, ETFs e BDRs, com nota pessoal **cifrada**
- **Alertas** de preço e de variação no dia → notificação **no desktop (tempo real) e no celular (push)**, porque é a mesma conta
- **Análise do ativo**: gráfico com médias móveis, retorno, volatilidade, drawdown, IFR, Sharpe, P/L, P/VP, DY, ROE, preço teto (Bazin) e valor justo (Graham)
- **Mercado**: Ibovespa, IFIX, Selic, CDI, IPCA, dólar (Banco Central) e maiores altas e baixas
- **Resumo diário** (opcional) dos favoritos depois do fechamento, em dias úteis
- **Notícias e tendências**: manchetes por ativo, termômetro positivo/negativo e termos em alta
- **Calculadoras**: renda fixa com IR e IOF (CDB, LCI/LCA, Tesouro, poupança), comparador de títulos, juros compostos, projeção de ações e FIIs com dividendos, preço médio, número mágico
- **Configurações**: notificações, servidor, iniciar com o Windows, bandeja, trocar senha, sessões, **limpar cache e apagar os dados do PC**, exportar dados e excluir a conta (LGPD)
- **Administração**: estatísticas, ativar/desativar contas e promover admins

## Arquitetura

```mermaid
flowchart LR
  subgraph PC[Computador]
    D[App desktop<br/>Electron + React]
  end
  subgraph Cel[Celular]
    M[App Expo]
  end
  subgraph Servidor
    C[Caddy<br/>HTTPS] --> A[API Fastify]
    A --> P[(PostgreSQL)]
    A --> W[Verificador de alertas]
  end
  D -- REST + WebSocket --> C
  M -- REST --> C
  W -- push --> E[Expo Push] --> M
  W -- tempo real --> D
  A -- cotações --> B[brapi.dev]
  A -- Selic, CDI, IPCA, dólar --> BC[Banco Central SGS]
  A -- RSS --> N[Google Notícias / InfoMoney]
```

```
radar-invest/
├─ packages/shared   cálculos, métricas, carteira, validação (zod), cliente da API — usado por todos
├─ apps/api          Fastify, Drizzle ORM, PostgreSQL, WebSocket, push, alertas
├─ apps/desktop      Electron (processo principal + preload) e React (Vite)
├─ apps/mobile       Expo / React Native
├─ deploy/           Caddyfile, backup e restauração
└─ docs/             deploy, contingência, segurança e rotas da API
```

Decisões principais:

- **Um pacote compartilhado** (`@radar/shared`) com as contas de renda fixa, métricas e o cliente da API: desktop, celular e servidor calculam igual.
- **Fonte de dados trocável**: `MARKET_PROVIDER=brapi` (dados reais) ou `mock` (simulado, para testar sem internet). Para outra fonte basta implementar `FonteMercado`.
- **Cache com “último valor bom”**: se a fonte cair, a API continua respondendo com o dado mais recente.
- **Notificação em dois canais**: o desktop recebe por WebSocket mantido no processo principal (funciona minimizado na bandeja) e o celular por push do Expo.

## Rodando localmente

Requisitos: Node 22.12+ e npm.

```bash
npm install
npm run setup     # cria apps/api/.env com chaves novas e compila o shared
npm run dev       # sobe a API (http://127.0.0.1:3333) e abre o app desktop
```

Entre com a **conta de teste**: `teste@radar.dev` / `RadarTeste2026`. Ela é admin e já vem com favoritos, carteira, alertas e uma notificação; um alerta de VALE3 dispara em ~30 s para você ver a notificação chegando.

- O banco fica em `apps/api/.dados` (PostgreSQL embutido): contas, favoritos, carteira e preferências continuam lá depois de fechar. Para zerar, apague essa pasta.
- Os dados de mercado começam **simulados** (`MARKET_PROVIDER=mock`). Para dados reais, crie um token grátis em [brapi.dev](https://brapi.dev) e troque no `apps/api/.env`: `MARKET_PROVIDER=brapi` e `BRAPI_TOKEN=...`.
- A conta de teste só existe em desenvolvimento (`DEMO_USER=true`); a API recusa essa opção em produção.

Versão web (o mesmo app, no navegador):

```bash
npm run dev:web   # sobe a API e abre http://127.0.0.1:5173
npm run build:web # gera apps/desktop/dist-web, pronto para servir em qualquer hospedagem estática
```

No navegador a sessão fica no `localStorage` (no desktop fica cifrada pelo Windows) e os avisos de alerta usam a notificação do navegador. Em produção o Caddy serve o site e a API no mesmo domínio.

Celular:

```bash
cd apps/mobile
npm install
npx expo start        # abra no Expo Go ou num emulador
```

No emulador Android a API do seu PC fica em `http://10.0.2.2:3333`; no celular na mesma rede Wi-Fi use o IP do PC (`http://192.168.x.x:3333`). Fora de casa (4G), use um túnel HTTPS ou o servidor de produção: veja [docs/deploy.md](docs/deploy.md#testar-o-celular-fora-da-sua-rede).

## Testes

```bash
npm run check        # lint + formatação + tipos + todos os testes
npm test             # só os testes
```

| Pacote | O que é testado |
| --- | --- |
| shared (42) | IR regressivo, IOF, renda fixa, juros compostos, projeção de FIIs, indicadores técnicos e fundamentalistas, sentimento, validações, cliente da API (refresh automático, refresh único em paralelo, rede caindo) |
| api (57) | cadastro, aceite dos termos, login, bloqueio após 5 erros, limite por IP, rotação de refresh token e detecção de reuso, troca de senha derrubando sessões, CORS, cabeçalhos de segurança, isolamento entre usuários, cifra no banco, alertas disparando com cooldown, push, WebSocket de ponta a ponta, exportação e exclusão (LGPD), permissões de admin, carteira (preço médio, venda parcial, isolamento), resumo diário em dias úteis, limpeza de dados antigos, apagar dados mantendo a conta, conta de teste, **fuzzing de todas as rotas** com entradas maliciosas, **duas instâncias com Redis** (WebSocket, limite e líder dos jobs), parsers da brapi, do Banco Central e de RSS |
| desktop (9) | tradução completa PT/EN, login → painel, carteira, calculadora, validação do servidor, leitura de números em formato brasileiro |

Os testes da API sobem um PostgreSQL real em memória (PGlite), então valem como **testes de regressão** de ponta a ponta das rotas.

## Gerar o instalador do Windows

```bash
npm run dist:win -w apps/desktop      # no Windows → apps/desktop/release/RadarInvest-Setup-x.y.z.exe
```

Ou pelo GitHub: **Actions → Desktop (.exe) → Run workflow**. Veja [docs/deploy.md](docs/deploy.md).

## Workflows (todos manuais)

| Workflow | O que faz |
| --- | --- |
| CI | lint, formatação, tipos, testes e build da versão web |
| Segurança | gitleaks, npm audit e CodeQL (análise estática) |
| DAST (ZAP) | sobe a API e ataca todas as rotas com o OWASP ZAP (análise dinâmica) |
| Desktop (.exe) | gera o instalador NSIS e cria um Release em rascunho |
| Mobile (EAS) | build Android/iOS na nuvem do Expo |
| Deploy API | testes → backup → deploy por SSH com rollback automático |

Nenhum roda sozinho. Para ligar o CI em push/PR, crie a variável `ACTIONS_ENABLED=true` no repositório e descomente o gatilho no arquivo.

## Documentação

- [Deploy](docs/deploy.md): servidor grátis, domínio, HTTPS, instalador e celular
- [Contingência](docs/contingencia.md): o que fazer quando algo cai
- [Segurança](docs/seguranca.md): como os dados são protegidos e troca de chaves
- [API](docs/api.md): rotas
- [Escalar](docs/escalar.md): Redis e banco gerenciado para muitos usuários (desligado por padrão)
- [Política de Privacidade](apps/desktop/src/legal/privacidade.pt.md) e [Termos de Uso](apps/desktop/src/legal/termos.pt.md), também abertos dentro do app

## Licença

Uso pessoal e de estudo. Todos os direitos reservados (veja [LICENSE](LICENSE)).
