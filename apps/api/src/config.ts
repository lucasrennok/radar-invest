import { z } from 'zod';

const booleano = z
  .enum(['true', 'false', '1', '0'])
  .optional()
  .transform((v) => v === 'true' || v === '1');

const esquema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3333),
  HOST: z.string().default('0.0.0.0'),
  DATABASE_URL: z.string().default(''),
  /** Banco gerenciado (Neon, Supabase, RDS...): "true" exige TLS com certificado válido; "no-verify" aceita certificado próprio. */
  DATABASE_SSL: z.enum(['false', 'true', 'no-verify']).default('false'),
  /** Conexões abertas por instância. Some instâncias × pool e mantenha abaixo do limite do seu plano. */
  DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(200).default(10),
  /** Opcional. Com Redis, várias instâncias da API dividem tickets, limite de requisições, WebSocket e jobs. */
  REDIS_URL: z.string().default(''),
  /** Sem DATABASE_URL (só fora de produção): pasta do banco embutido. "memoria" = não grava em disco. */
  LOCAL_DATA_DIR: z.string().default('.dados'),
  /** Cria a conta de teste com dados de exemplo ao subir. Nunca em produção. */
  DEMO_USER: booleano.default(false),
  /** Segredo dos tokens de acesso (mínimo 32 caracteres). */
  JWT_SECRET: z.string().min(32, 'JWT_SECRET precisa ter pelo menos 32 caracteres.'),
  ACCESS_TOKEN_MINUTES: z.coerce.number().int().min(1).max(120).default(15),
  REFRESH_TOKEN_DAYS: z.coerce.number().int().min(1).max(365).default(30),
  /** Chave AES-256 em base64 (32 bytes) para dados cifrados no banco. Gere com: npm run gen:key -w apps/api */
  ENCRYPTION_KEY: z.string().refine((k) => Buffer.from(k, 'base64').length === 32, 'ENCRYPTION_KEY precisa ter 32 bytes em base64.'),
  /** Chave anterior, só para ler dados durante a troca de chave. */
  ENCRYPTION_KEY_PREVIOUS: z.string().optional(),
  /** Origens liberadas no CORS. app://radar é o app desktop; o celular não usa CORS. */
  CORS_ORIGINS: z.string().default('app://radar'),
  ADMIN_EMAILS: z.string().default(''),
  REGISTRATION_OPEN: booleano.default(true),
  MARKET_PROVIDER: z.enum(['brapi', 'mock']).default('brapi'),
  BRAPI_TOKEN: z.string().default(''),
  ALERT_INTERVAL_SECONDS: z.coerce.number().int().min(15).max(3600).default(60),
  ALERT_COOLDOWN_MINUTES: z.coerce.number().int().min(1).max(1440).default(60),
  JOBS_ENABLED: booleano.default(true),
  /** Publica /openapi.json (lista das rotas, usada pela análise dinâmica). Desligado em produção, a menos que ligue. */
  OPENAPI_ENABLED: z.enum(['true', 'false', '1', '0']).optional(),
  EXPO_ACCESS_TOKEN: z.string().default(''),
  /** Tentativas por minuto, por IP, nas rotas de login/cadastro/renovação. */
  AUTH_RATE_LIMIT: z.coerce.number().int().min(1).max(10000).default(10),
  /** Requisições por minuto, por IP, no resto da API. */
  RATE_LIMIT: z.coerce.number().int().min(10).max(100000).default(120),
  TRUST_PROXY: booleano.default(false),
  /** Contato do operador mostrado na Política de privacidade e nos Termos (e-mail ou site). */
  CONTATO_PRIVACIDADE: z.string().max(200).default(''),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Config = z.infer<typeof esquema>;

export function carregarConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const resultado = esquema.safeParse(env);
  if (!resultado.success) {
    const problemas = resultado.error.issues.map((i) => `- ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`Configuração inválida:\n${problemas}`);
  }
  if (resultado.data.NODE_ENV === 'production' && resultado.data.DEMO_USER) {
    throw new Error('DEMO_USER não pode ser usado em produção.');
  }
  if (resultado.data.NODE_ENV === 'production' && !resultado.data.DATABASE_URL) {
    throw new Error('DATABASE_URL é obrigatório em produção.');
  }
  return resultado.data;
}

export const lista = (texto: string): string[] =>
  texto
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
