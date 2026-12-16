import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { montar } from './ajuda.js';

let t: Awaited<ReturnType<typeof montar>>;
beforeAll(async () => {
  t = await montar();
});
afterAll(() => t.fechar());

describe('carteira', () => {
  it('registra compras recalculando o preço médio e resume com as cotações', async () => {
    const u = await t.novoUsuario();
    const c1 = await t.app.inject({
      method: 'POST',
      url: '/portfolio',
      headers: u.auth,
      payload: { ticker: 'PETR4', quantidade: 100, preco: 30 },
    });
    expect(c1.statusCode).toBe(201);
    const c2 = await t.app.inject({
      method: 'POST',
      url: '/portfolio',
      headers: u.auth,
      payload: { ticker: 'PETR4', quantidade: 100, preco: 40 },
    });
    expect(c2.statusCode).toBe(200);
    expect(c2.json()).toMatchObject({ quantidade: 200, precoMedio: 35 });
    await t.app.inject({
      method: 'POST',
      url: '/portfolio',
      headers: u.auth,
      payload: { ticker: 'MXRF11', tipo: 'fii', quantidade: 1000, preco: 10, dividendYield: 0.12 },
    });

    const r = (await t.app.inject({ method: 'GET', url: '/portfolio', headers: u.auth })).json();
    expect(r.posicoes).toHaveLength(2);
    expect(r.resumo.investido).toBe(200 * 35 + 1000 * 10);
    // PETR4 simulado a R$ 38,50 e MXRF11 a R$ 9,60
    expect(r.resumo.valorAtual).toBeCloseTo(200 * 38.5 + 1000 * 9.6);
    expect(r.resumo.rendaMensalEstimada).toBeCloseTo((9600 * 0.12) / 12);
    expect(r.resumo.alocacao.map((a: { tipo: string }) => a.tipo).sort()).toEqual(['acao', 'fii']);
  });

  it('vende parte, recusa vender mais do que tem e remove ao vender tudo', async () => {
    const u = await t.novoUsuario();
    const p = (
      await t.app.inject({ method: 'POST', url: '/portfolio', headers: u.auth, payload: { ticker: 'VALE3', quantidade: 50, preco: 60 } })
    ).json();
    const parte = await t.app.inject({ method: 'PATCH', url: `/portfolio/${p.id}`, headers: u.auth, payload: { vender: 20 } });
    expect(parte.json()).toMatchObject({ quantidade: 30, precoMedio: 60 });
    expect((await t.app.inject({ method: 'PATCH', url: `/portfolio/${p.id}`, headers: u.auth, payload: { vender: 31 } })).statusCode).toBe(
      400,
    );
    expect((await t.app.inject({ method: 'PATCH', url: `/portfolio/${p.id}`, headers: u.auth, payload: { vender: 30 } })).statusCode).toBe(
      204,
    );
    expect((await t.app.inject({ method: 'GET', url: '/portfolio', headers: u.auth })).json().posicoes).toHaveLength(0);
  });

  it('isola as carteiras entre usuários e entra na exportação', async () => {
    const a = await t.novoUsuario();
    const b = await t.novoUsuario();
    const p = (
      await t.app.inject({ method: 'POST', url: '/portfolio', headers: a.auth, payload: { ticker: 'ITUB4', quantidade: 10, preco: 30 } })
    ).json();
    expect((await t.app.inject({ method: 'GET', url: '/portfolio', headers: b.auth })).json().posicoes).toHaveLength(0);
    expect(
      (await t.app.inject({ method: 'PATCH', url: `/portfolio/${p.id}`, headers: b.auth, payload: { quantidade: 1 } })).statusCode,
    ).toBe(404);
    expect((await t.app.inject({ method: 'DELETE', url: `/portfolio/${p.id}`, headers: b.auth })).statusCode).toBe(404);
    const exp = (await t.app.inject({ method: 'GET', url: '/me/export', headers: a.auth })).json();
    expect(exp.carteira[0]).toMatchObject({ ticker: 'ITUB4', quantidade: 10 });
  });

  it('valida a entrada', async () => {
    const u = await t.novoUsuario();
    expect(
      (await t.app.inject({ method: 'POST', url: '/portfolio', headers: u.auth, payload: { ticker: 'PETR4', quantidade: -1, preco: 10 } }))
        .statusCode,
    ).toBe(400);
    expect(
      (
        await t.app.inject({
          method: 'POST',
          url: '/portfolio',
          headers: u.auth,
          payload: { ticker: 'PETR4', quantidade: 1, preco: 10, dividendYield: 5 },
        })
      ).statusCode,
    ).toBe(400);
  });
});
