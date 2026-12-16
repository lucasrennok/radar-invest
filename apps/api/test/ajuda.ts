import { randomBytes } from 'node:crypto';
import { carregarConfig } from '../src/config.js';
import { conectarEmMemoria } from '../src/db/client.js';
import { criarApp } from '../src/app.js';
import { FonteSimulada } from '../src/market/mock.js';
import { EnviadorMemoria } from '../src/notifications/push.js';

export async function montar(extra: Record<string, string> = {}) {
  const config = carregarConfig({
    NODE_ENV: 'test',
    JWT_SECRET: randomBytes(32).toString('hex'),
    ENCRYPTION_KEY: randomBytes(32).toString('base64'),
    MARKET_PROVIDER: 'mock',
    JOBS_ENABLED: 'false',
    AUTH_RATE_LIMIT: '1000',
    RATE_LIMIT: '100000',
    ...extra,
  });
  const banco = await conectarEmMemoria();
  await banco.migrar();
  const fonte = new FonteSimulada();
  const push = new EnviadorMemoria();
  const { app, ctx, alertas, rotinas } = await criarApp({ config, banco, fonteMercado: fonte, fonteIndicadores: fonte, push });
  await app.ready();

  let n = 0;
  async function novoUsuario(nome = 'Teste') {
    const email = `u${++n}-${randomBytes(3).toString('hex')}@exemplo.com`;
    const senha = 'senhaForte123';
    const r = await app.inject({ method: 'POST', url: '/auth/register', payload: { nome, email, senha } });
    if (r.statusCode !== 201) throw new Error(r.body);
    const login = await app.inject({ method: 'POST', url: '/auth/login', payload: { email, senha, dispositivo: 'teste' } });
    const tokens = login.json() as { accessToken: string; refreshToken: string };
    return {
      email,
      senha,
      id: (r.json() as { id: string }).id,
      papel: (r.json() as { papel: string }).papel,
      tokens,
      auth: { authorization: `Bearer ${tokens.accessToken}` },
    };
  }

  return {
    app,
    ctx,
    alertas,
    rotinas,
    fonte,
    push,
    novoUsuario,
    fechar: async () => {
      await app.close();
      await banco.fechar();
    },
  };
}
