import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import swagger from '@fastify/swagger';
import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify';
import { lista, type Config } from './config.js';
import type { Contexto } from './contexto.js';
import type { ConexaoBanco } from './db/client.js';
import { Auditoria } from './lib/auditoria.js';
import { Cifra } from './lib/cifra.js';
import { ErroApi, naoAutorizado } from './lib/erros.js';
import { ServicoTokens, type Sessao } from './lib/tokens.js';
import { FonteBcb } from './market/bcb.js';
import { FonteBrapi } from './market/brapi.js';
import { FonteSimulada } from './market/mock.js';
import type { FonteIndicadores, FonteMercado } from './market/provider.js';
import { ServicoMercado } from './market/servico.js';
import { ServicoNoticias } from './news/noticias.js';
import { HubTempoReal } from './notifications/hub.js';
import { conectarRedis, type ConexaoRedis } from './lib/redis.js';
import { EnviadorExpo, type EnviadorPush } from './notifications/push.js';
import { ServicoNotificacoes } from './notifications/servico.js';
import { VerificadorAlertas } from './jobs/alertas.js';
import { Rotinas } from './jobs/rotinas.js';
import { rotasAdmin } from './routes/admin.js';
import { rotasAuth } from './routes/auth.js';
import { rotasCarteira } from './routes/carteira.js';
import { rotasListas } from './routes/listas.js';
import { rotasMe } from './routes/me.js';
import { rotasMercado } from './routes/mercado.js';
import { rotasTempoReal } from './routes/tempoReal.js';

declare module 'fastify' {
  interface FastifyInstance {
    autenticar: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
  interface FastifyRequest {
    sessao?: Sessao;
  }
}

export interface Dependencias {
  config: Config;
  banco: ConexaoBanco;
  /** Substituíveis nos testes. */
  fonteMercado?: FonteMercado;
  fonteIndicadores?: FonteIndicadores;
  push?: EnviadorPush;
  fetcher?: typeof fetch;
  /** Conexão Redis já aberta (testes). Sem ela, abre uma se REDIS_URL estiver definido. */
  redis?: ConexaoRedis;
}

export interface App {
  app: FastifyInstance;
  ctx: Contexto;
  alertas: VerificadorAlertas;
  rotinas: Rotinas;
  redis?: ConexaoRedis;
}

export async function criarApp(deps: Dependencias): Promise<App> {
  const { config, banco } = deps;
  const app = Fastify({
    trustProxy: config.TRUST_PROXY,
    bodyLimit: 256 * 1024,
    logger:
      config.NODE_ENV === 'test'
        ? false
        : {
            level: config.LOG_LEVEL,
            // Nunca loga senha, token nem cabeçalho de autorização
            redact: {
              paths: [
                'req.headers.authorization',
                'req.headers.cookie',
                '*.senha',
                '*.novaSenha',
                '*.senhaAtual',
                '*.refreshToken',
                '*.pushToken',
              ],
              censor: '[oculto]',
            },
          },
  });

  const simulada = new FonteSimulada();
  const fonteMercado =
    deps.fonteMercado ?? (config.MARKET_PROVIDER === 'mock' ? simulada : new FonteBrapi(config.BRAPI_TOKEN, deps.fetcher));
  const fonteIndicadores = deps.fonteIndicadores ?? (config.MARKET_PROVIDER === 'mock' ? simulada : new FonteBcb(deps.fetcher));
  const cifra = new Cifra(config.ENCRYPTION_KEY, config.ENCRYPTION_KEY_PREVIOUS);
  const redis = deps.redis ?? (config.REDIS_URL ? conectarRedis(config.REDIS_URL) : undefined);
  const hub = new HubTempoReal(redis);
  await hub.iniciar();
  const ctx: Contexto = {
    config,
    db: banco.db,
    ping: banco.ping,
    cifra,
    tokens: new ServicoTokens(banco.db, config.JWT_SECRET, config.ACCESS_TOKEN_MINUTES, config.REFRESH_TOKEN_DAYS),
    auditoria: new Auditoria(banco.db, config.JWT_SECRET),
    mercado: new ServicoMercado(fonteMercado, fonteIndicadores),
    noticias: new ServicoNoticias(deps.fetcher),
    hub,
    notificacoes: new ServicoNotificacoes(
      banco.db,
      hub,
      deps.push ?? new EnviadorExpo(config.EXPO_ACCESS_TOKEN, deps.fetcher),
      cifra,
      app.log,
    ),
  };
  const rotinas = new Rotinas(banco.db, ctx.mercado, ctx.notificacoes, app.log);
  const alertas = new VerificadorAlertas(banco.db, ctx.mercado, ctx.notificacoes, config.ALERT_COOLDOWN_MINUTES * 60_000, app.log);

  await app.register(helmet, { contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } } });
  const origens = lista(config.CORS_ORIGINS);
  // Só o app desktop (app://radar) precisa de CORS; o celular não usa. Acrescente origens se fizer um painel web.
  await app.register(cors, { origin: origens.length ? origens : false, credentials: false });
  await app.register(rateLimit, {
    max: config.RATE_LIMIT,
    timeWindow: '1 minute',
    keyGenerator: (req) => req.ip,
    // Com Redis o limite vale somando todas as instâncias; sem ele, é por instância.
    ...(redis ? { redis: redis.cmd, nameSpace: 'radar:limite:', skipOnError: false } : {}),
  });
  await app.register(websocket, { options: { maxPayload: 4096 } });

  const openapi = config.OPENAPI_ENABLED ? ['true', '1'].includes(config.OPENAPI_ENABLED) : config.NODE_ENV !== 'production';
  if (openapi) {
    await app.register(swagger, {
      openapi: {
        info: { title: 'Radar Invest API', version: '0.1.0', description: 'Rotas da plataforma. Veja docs/api.md.' },
        components: { securitySchemes: { bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
        security: [{ bearer: [] }],
      },
    });
  }

  app.decorateRequest('sessao', undefined);
  app.decorate('autenticar', async (req: FastifyRequest) => {
    const cabecalho = req.headers.authorization;
    if (!cabecalho?.startsWith('Bearer ')) throw naoAutorizado();
    req.sessao = await ctx.tokens.verificarAcesso(cabecalho.slice(7));
  });

  app.setErrorHandler((erro: Error & { statusCode?: number; code?: string }, req, reply) => {
    if (erro instanceof ErroApi) return reply.code(erro.status).send({ erro: erro.codigo, mensagem: erro.message });
    if (erro.statusCode === 429) return reply.code(429).send({ erro: 'LIMITE', mensagem: 'Muitas requisições. Espere um pouco.' });
    if (erro.statusCode && erro.statusCode < 500) {
      return reply.code(erro.statusCode).send({ erro: 'REQUISICAO', mensagem: 'Requisição inválida.' });
    }
    req.log.error(erro);
    return reply.code(500).send({ erro: 'INTERNO', mensagem: 'Erro interno. Tente de novo.' });
  });
  app.setNotFoundHandler((_req, reply) => reply.code(404).send({ erro: 'NAO_ENCONTRADO', mensagem: 'Rota não encontrada.' }));

  app.get('/health', async (_req, reply) => {
    try {
      await ctx.ping();
      return {
        status: 'ok',
        banco: 'ok',
        fonte: ctx.mercado.nomeFonte,
        versao: process.env.npm_package_version ?? '0.1.0',
        contato: config.CONTATO_PRIVACIDADE || null,
      };
    } catch {
      return reply.code(503).send({ status: 'erro', banco: 'falhou' });
    }
  });

  if (openapi) app.get('/openapi.json', { schema: { hide: true } }, async () => app.swagger());

  for (const rotas of [rotasAuth, rotasMe, rotasListas, rotasCarteira, rotasMercado, rotasAdmin, rotasTempoReal]) {
    await app.register(async (escopo) => rotas(escopo, ctx));
  }

  return { app, ctx, alertas, rotinas, redis };
}
