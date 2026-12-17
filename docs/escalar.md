# Escalar para muitos usuários

O padrão é **uma instância da API + Postgres no mesmo servidor**, o que aguenta tranquilamente uso pessoal e algumas centenas de pessoas. Tudo abaixo já está pronto no código, mas **desligado**: só liga quando você preenche as variáveis.

## O que muda com várias instâncias

| Parte | Uma instância (padrão) | Várias instâncias (`REDIS_URL`) |
| --- | --- | --- |
| Ticket do WebSocket | memória | Redis (`SET EX 30` + `GETDEL`), vale em qualquer instância |
| Notificação em tempo real | entrega direto | publicada no canal `radar:tempo-real`; a instância que segura o WebSocket entrega |
| "Sair de todos os aparelhos" / excluir conta | derruba os WebSockets locais | avisa todas as instâncias pelo mesmo canal |
| Limite de requisições | por instância | somado entre todas (`radar:limite:*`) |
| Jobs (alertas e rotinas) | rodam nesta instância | só a **líder** roda (`radar:lider:jobs`, renovada a cada 10 s); se ela cair, outra assume em até 30 s |
| Cache de cotações | memória | memória (cada instância consulta a fonte) |

Os testes em `apps/api/test/escala.test.ts` sobem **duas APIs com o mesmo banco e um Redis de verdade** e conferem cada linha dessa tabela.

## 1. Banco gerenciado (Neon, Supabase, RDS…)

No `.env` do servidor:

```bash
DATABASE_URL=postgres://usuario:senha@host:5432/radar
DATABASE_SSL=true          # no-verify só se o provedor usar certificado próprio
DATABASE_POOL_MAX=10       # instâncias × pool precisa caber no limite de conexões do plano
```

O `docker-compose.yml` usa esse `DATABASE_URL` no lugar do Postgres local. As migrações rodam sozinhas ao subir. Para levar os dados atuais: `docker compose exec db pg_dump -U radar radar > radar.sql` e `psql "$DATABASE_URL" < radar.sql`.

Com o banco fora, você pode parar o container `db` e o `backup` (o provedor faz backup), mas confira a retenção do plano.

## 2. Várias instâncias da API

```bash
# no .env
REDIS_URL=redis://redis:6379

docker compose --profile escala up -d --build --scale api=3
```

- O Redis do compose não fica exposto, não grava em disco (só guarda dados temporários) e tem limite de 64 MB.
- O Caddy consulta o DNS do Docker a cada 10 s e reparte as requisições entre as instâncias. Não precisa de sessão "grudada": o ticket do WebSocket e as notificações passam pelo Redis.
- Para Redis gerenciado (Upstash, Redis Cloud…), use a URL com TLS: `REDIS_URL=rediss://default:senha@host:porta`.
- Se o Redis cair, as rotas com limite de requisições respondem erro e os jobs param (nenhuma instância consegue provar que é a líder). Isso evita alertas duplicados; volta sozinho quando o Redis voltar.

## 3. Limites que continuam valendo

- **brapi grátis**: 1.000 requisições/mês, sem FIIs, 1 ativo por requisição. Com muita gente usando, o cache por instância não basta: passe para um plano pago ou troque a fonte implementando `FonteMercado` (`apps/api/src/market`).
- **Push do Expo**: grátis, com limite de 600 notificações/segundo por projeto.
- **Servidor**: comece subindo memória/CPU da VM antes de multiplicar instâncias; costuma ser mais barato.

## Checklist

- [ ] `DATABASE_SSL=true` e `curl https://SEU_DOMINIO/health` mostrando `"banco":"ok"`
- [ ] `docker compose --profile escala ps` com o `redis` saudável
- [ ] `docker compose logs api | grep "assumiu os jobs"` aparece em **uma** instância só
- [ ] Notificação de teste (Configurações → Testar) chegando no desktop e no celular
