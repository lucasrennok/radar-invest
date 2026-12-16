import { expect, it } from 'vitest';
import { carregarConfig } from '../src/config.js';
import { CONTA_DEMO, criarContaDemo } from '../src/db/demo.js';
import { montar } from './ajuda.js';

it('cria a conta de teste uma vez só, com dados, e ela consegue entrar', async () => {
  const t = await montar();
  expect(await criarContaDemo(t.ctx.db, t.ctx.cifra)).toBe(true);
  expect(await criarContaDemo(t.ctx.db, t.ctx.cifra)).toBe(false);
  const login = await t.app.inject({ method: 'POST', url: '/auth/login', payload: { email: CONTA_DEMO.email, senha: CONTA_DEMO.senha } });
  expect(login.statusCode).toBe(200);
  const auth = { authorization: `Bearer ${login.json().accessToken}` };
  expect((await t.app.inject({ method: 'GET', url: '/favorites', headers: auth })).json()).toHaveLength(5);
  expect((await t.app.inject({ method: 'GET', url: '/portfolio', headers: auth })).json().posicoes).toHaveLength(4);
  expect(await t.alertas.verificar()).toBeGreaterThanOrEqual(1); // o alerta de VALE3 dispara
  await t.fechar();
});

it('recusa conta de teste em produção', () => {
  expect(() =>
    carregarConfig({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgres://x',
      JWT_SECRET: 'x'.repeat(40),
      ENCRYPTION_KEY: Buffer.alloc(32).toString('base64'),
      DEMO_USER: 'true',
    }),
  ).toThrow(/DEMO_USER/);
});
