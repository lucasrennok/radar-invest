import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { dispositivos, favoritos } from '../src/db/schema.js';
import { montar } from './ajuda.js';

let t: Awaited<ReturnType<typeof montar>>;
beforeAll(async () => {
  t = await montar();
});
afterAll(() => t.fechar());

describe('favoritos', () => {
  it('cria, lista, edita a nota e remove; a nota fica cifrada no banco', async () => {
    const u = await t.novoUsuario();
    const r = await t.app.inject({
      method: 'POST',
      url: '/favorites',
      headers: u.auth,
      payload: { ticker: ' petr4 ', nota: 'comprar abaixo de 30' },
    });
    expect(r.statusCode).toBe(201);
    const fav = r.json();
    expect(fav.ticker).toBe('PETR4');
    expect(fav.nota).toBe('comprar abaixo de 30');

    const [bruto] = await t.ctx.db.select().from(favoritos).where(eq(favoritos.id, fav.id));
    expect(bruto!.notaCifrada).not.toContain('comprar');

    const dup = await t.app.inject({ method: 'POST', url: '/favorites', headers: u.auth, payload: { ticker: 'PETR4' } });
    expect(dup.statusCode).toBe(409);

    const edit = await t.app.inject({ method: 'PATCH', url: `/favorites/${fav.id}`, headers: u.auth, payload: { nota: null } });
    expect(edit.json().nota).toBeNull();

    const lista = await t.app.inject({ method: 'GET', url: '/favorites', headers: u.auth });
    expect(lista.json()).toHaveLength(1);
    expect((await t.app.inject({ method: 'DELETE', url: `/favorites/${fav.id}`, headers: u.auth })).statusCode).toBe(204);
  });

  it('um usuário não vê nem apaga os favoritos de outro', async () => {
    const a = await t.novoUsuario();
    const b = await t.novoUsuario();
    const fav = (
      await t.app.inject({ method: 'POST', url: '/favorites', headers: a.auth, payload: { ticker: 'VALE3', tipo: 'acao' } })
    ).json();
    expect((await t.app.inject({ method: 'GET', url: '/favorites', headers: b.auth })).json()).toHaveLength(0);
    expect((await t.app.inject({ method: 'DELETE', url: `/favorites/${fav.id}`, headers: b.auth })).statusCode).toBe(404);
    expect((await t.app.inject({ method: 'PATCH', url: `/favorites/${fav.id}`, headers: b.auth, payload: { nota: 'x' } })).statusCode).toBe(
      404,
    );
  });

  it('recusa ticker inválido e id que não é uuid', async () => {
    const u = await t.novoUsuario();
    expect(
      (await t.app.inject({ method: 'POST', url: '/favorites', headers: u.auth, payload: { ticker: "PETR4'; drop table--" } })).statusCode,
    ).toBe(400);
    expect((await t.app.inject({ method: 'DELETE', url: '/favorites/1', headers: u.auth })).statusCode).toBe(400);
  });
});

describe('alertas', () => {
  it('valida valores e isola por usuário', async () => {
    const a = await t.novoUsuario();
    const b = await t.novoUsuario();
    const ruim = await t.app.inject({
      method: 'POST',
      url: '/alerts',
      headers: a.auth,
      payload: { ticker: 'PETR4', condicao: 'preco_abaixo', valor: -1 },
    });
    expect(ruim.statusCode).toBe(400);
    const ok = await t.app.inject({
      method: 'POST',
      url: '/alerts',
      headers: a.auth,
      payload: { ticker: 'PETR4', condicao: 'preco_abaixo', valor: 30 },
    });
    expect(ok.statusCode).toBe(201);
    const id = ok.json().id;
    expect((await t.app.inject({ method: 'PATCH', url: `/alerts/${id}`, headers: b.auth, payload: { ativo: false } })).statusCode).toBe(
      404,
    );
    const patch = await t.app.inject({ method: 'PATCH', url: `/alerts/${id}`, headers: a.auth, payload: { valor: 32, repetir: true } });
    expect(patch.json()).toMatchObject({ valor: 32, repetir: true });
    expect((await t.app.inject({ method: 'PATCH', url: `/alerts/${id}`, headers: a.auth, payload: { valor: 0 } })).statusCode).toBe(400);
  });
});

describe('mercado', () => {
  it('devolve cotações, histórico, análise, busca e visão geral', async () => {
    const u = await t.novoUsuario();
    const q = await t.app.inject({ method: 'GET', url: '/market/quotes?tickers=PETR4,HGLG11', headers: u.auth });
    expect(q.json()).toHaveLength(2);
    const h = await t.app.inject({ method: 'GET', url: '/market/history/VALE3?range=3mo', headers: u.auth });
    expect(h.json().length).toBeGreaterThan(50);
    const a = await t.app.inject({ method: 'GET', url: '/market/analysis/ITUB4', headers: u.auth });
    expect(a.statusCode).toBe(200);
    expect(a.json().indicadores.pl).toBeGreaterThan(0);
    expect(a.json().tecnico).toHaveProperty('tendencia');
    expect((await t.app.inject({ method: 'GET', url: '/market/analysis/ZZZZ3', headers: u.auth })).statusCode).toBe(404);
    expect((await t.app.inject({ method: 'GET', url: '/market/search?q=log', headers: u.auth })).json()[0].ticker).toBe('HGLG11');
    const ov = await t.app.inject({ method: 'GET', url: '/market/overview', headers: u.auth });
    expect(ov.json().indicadores.length).toBe(4);
    expect((await t.app.inject({ method: 'GET', url: '/market/history/VALE3?range=99y', headers: u.auth })).statusCode).toBe(400);
  });

  it('exige login', async () => {
    expect((await t.app.inject({ method: 'GET', url: '/market/quotes?tickers=PETR4' })).statusCode).toBe(401);
  });
});

describe('notificações e alertas disparando', () => {
  it('dispara o alerta, cria notificação, manda push e respeita o cooldown', async () => {
    const u = await t.novoUsuario();
    await t.app.inject({
      method: 'POST',
      url: '/devices',
      headers: u.auth,
      payload: { plataforma: 'android', pushToken: 'ExponentPushToken[abc123]' },
    });
    const [disp] = await t.ctx.db.select().from(dispositivos).where(eq(dispositivos.usuarioId, u.id));
    expect(disp!.pushTokenCifrado).not.toContain('abc123');

    await t.app.inject({
      method: 'POST',
      url: '/alerts',
      headers: u.auth,
      payload: { ticker: 'WEGE3', condicao: 'preco_abaixo', valor: 40, repetir: true },
    });
    await t.app.inject({
      method: 'POST',
      url: '/alerts',
      headers: u.auth,
      payload: { ticker: 'WEGE3', condicao: 'variacao_dia_abaixo', valor: -5 },
    });

    t.fonte.ajustes.set('WEGE3', { preco: 50, variacaoDia: 0 });
    t.ctx.mercado.limparCache();
    expect(await t.alertas.verificar()).toBe(0);

    t.fonte.ajustes.set('WEGE3', { preco: 39, variacaoDia: -6 });
    t.ctx.mercado.limparCache();
    const antes = t.push.enviadas.length;
    expect(await t.alertas.verificar()).toBe(2);
    expect(t.push.enviadas.length - antes).toBe(2);
    expect(t.push.enviadas.at(-1)!.to).toBe('ExponentPushToken[abc123]');

    // cooldown: não repete na hora
    t.ctx.mercado.limparCache();
    expect(await t.alertas.verificar()).toBe(0);
    // o alerta sem "repetir" foi desativado
    const lista = (await t.app.inject({ method: 'GET', url: '/alerts', headers: u.auth })).json() as { condicao: string; ativo: boolean }[];
    expect(lista.find((a) => a.condicao === 'variacao_dia_abaixo')!.ativo).toBe(false);

    const n = await t.app.inject({ method: 'GET', url: '/notifications', headers: u.auth });
    expect(n.json().total).toBe(2);
    expect(n.json().naoLidas).toBe(2);
    expect((await t.app.inject({ method: 'POST', url: '/notifications/read', headers: u.auth, payload: {} })).statusCode).toBe(204);
    expect((await t.app.inject({ method: 'GET', url: '/notifications', headers: u.auth })).json().naoLidas).toBe(0);
  });

  it('entrega em tempo real para o desktop conectado (hub)', async () => {
    const u = await t.novoUsuario();
    const recebidas: string[] = [];
    const sair = t.ctx.hub.entrar(u.id, { readyState: 1, send: (d) => recebidas.push(d), close: () => undefined });
    await t.ctx.notificacoes.notificar(u.id, { titulo: 'Teste', corpo: 'Olá', ticker: 'PETR4' });
    expect(JSON.parse(recebidas[0]!)).toMatchObject({ tipo: 'notificacao', dados: { titulo: 'Teste' } });
    // preferência desliga o desktop
    await t.app.inject({ method: 'PATCH', url: '/me/preferences', headers: u.auth, payload: { notificarDesktop: false } });
    await t.ctx.notificacoes.notificar(u.id, { titulo: 'Outra', corpo: 'x' });
    expect(recebidas).toHaveLength(1);
    sair();
  });

  it('o ticket do WebSocket é de uso único', async () => {
    const u = await t.novoUsuario();
    const { ticket } = (await t.app.inject({ method: 'POST', url: '/ws/ticket', headers: u.auth })).json();
    expect(await t.ctx.hub.usarTicket(ticket)).toBe(u.id);
    expect(await t.ctx.hub.usarTicket(ticket)).toBeNull();
  });
});

describe('LGPD e administração', () => {
  it('exporta os dados e exclui a conta com a senha', async () => {
    const u = await t.novoUsuario();
    await t.app.inject({ method: 'POST', url: '/favorites', headers: u.auth, payload: { ticker: 'MXRF11', tipo: 'fii', nota: 'renda' } });
    const exp = await t.app.inject({ method: 'GET', url: '/me/export', headers: u.auth });
    expect(exp.json().favoritos[0]).toMatchObject({ ticker: 'MXRF11', nota: 'renda' });
    expect(exp.body).not.toMatch(/senhaHash|argon/);
    expect((await t.app.inject({ method: 'DELETE', url: '/me', headers: u.auth, payload: { senha: 'errada' } })).statusCode).toBe(401);
    expect((await t.app.inject({ method: 'DELETE', url: '/me', headers: u.auth, payload: { senha: u.senha } })).statusCode).toBe(204);
    const restos = await t.ctx.db.select().from(favoritos).where(eq(favoritos.usuarioId, u.id));
    expect(restos).toHaveLength(0);
    expect(
      (await t.app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: u.tokens.refreshToken } })).statusCode,
    ).toBe(401);
  });

  it('só admin acessa /admin e o admin pode desativar contas', async () => {
    const isolado = await montar();
    const admin = await isolado.novoUsuario('Admin');
    const comum = await isolado.novoUsuario('Comum');
    expect((await isolado.app.inject({ method: 'GET', url: '/admin/stats', headers: comum.auth })).statusCode).toBe(403);
    expect((await isolado.app.inject({ method: 'GET', url: '/admin/stats', headers: admin.auth })).json().usuarios).toBe(2);
    const d = await isolado.app.inject({
      method: 'PATCH',
      url: `/admin/users/${comum.id}`,
      headers: admin.auth,
      payload: { desativado: true },
    });
    expect(d.statusCode).toBe(200);
    expect(
      (await isolado.app.inject({ method: 'POST', url: '/auth/login', payload: { email: comum.email, senha: comum.senha } })).statusCode,
    ).toBe(401);
    expect(
      (await isolado.app.inject({ method: 'PATCH', url: `/admin/users/${admin.id}`, headers: admin.auth, payload: { desativado: true } }))
        .statusCode,
    ).toBe(400);
    await isolado.fechar();
  });
});

describe('apagar meus dados (manter conta)', () => {
  it('zera favoritos, carteira, alertas, notificações e preferências, mas o login continua', async () => {
    const u = await t.novoUsuario();
    await t.app.inject({ method: 'POST', url: '/favorites', headers: u.auth, payload: { ticker: 'PETR4' } });
    await t.app.inject({ method: 'POST', url: '/portfolio', headers: u.auth, payload: { ticker: 'PETR4', quantidade: 1, preco: 30 } });
    await t.app.inject({
      method: 'POST',
      url: '/alerts',
      headers: u.auth,
      payload: { ticker: 'PETR4', condicao: 'preco_abaixo', valor: 10 },
    });
    await t.app.inject({ method: 'PATCH', url: '/me/preferences', headers: u.auth, payload: { resumoDiario: true } });
    expect((await t.app.inject({ method: 'DELETE', url: '/me/data', headers: u.auth, payload: { senha: 'errada' } })).statusCode).toBe(401);
    expect((await t.app.inject({ method: 'DELETE', url: '/me/data', headers: u.auth, payload: { senha: u.senha } })).statusCode).toBe(204);
    expect((await t.app.inject({ method: 'GET', url: '/favorites', headers: u.auth })).json()).toHaveLength(0);
    expect((await t.app.inject({ method: 'GET', url: '/portfolio', headers: u.auth })).json().posicoes).toHaveLength(0);
    expect((await t.app.inject({ method: 'GET', url: '/alerts', headers: u.auth })).json()).toHaveLength(0);
    expect((await t.app.inject({ method: 'GET', url: '/me', headers: u.auth })).json().preferencias).toEqual({});
    expect((await t.app.inject({ method: 'POST', url: '/auth/login', payload: { email: u.email, senha: u.senha } })).statusCode).toBe(200);
  });
});
