import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { montar } from './ajuda.js';

let t: Awaited<ReturnType<typeof montar>>;
beforeAll(async () => {
  t = await montar();
});
afterAll(() => t.fechar());

describe('autenticação', () => {
  it('o primeiro usuário vira admin e os seguintes não', async () => {
    const a = await t.novoUsuario();
    const b = await t.novoUsuario();
    expect(a.papel).toBe('admin');
    expect(b.papel).toBe('usuario');
  });

  it('recusa senha fraca, e-mail inválido e e-mail repetido', async () => {
    const fraca = await t.app.inject({ method: 'POST', url: '/auth/register', payload: { nome: 'X Y', email: 'a@b.com', senha: '123' } });
    expect(fraca.statusCode).toBe(400);
    expect(fraca.json().mensagem).toMatch(/senha/i);
    const email = await t.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { nome: 'X Y', email: 'nao-email', senha: 'senhaForte123' },
    });
    expect(email.statusCode).toBe(400);
    const u = await t.novoUsuario();
    const repetido = await t.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { nome: 'X Y', email: u.email.toUpperCase(), senha: 'senhaForte123' },
    });
    expect(repetido.statusCode).toBe(409);
  });

  it('não diz se o e-mail existe ao errar o login', async () => {
    const u = await t.novoUsuario();
    const errada = await t.app.inject({ method: 'POST', url: '/auth/login', payload: { email: u.email, senha: 'errada123456' } });
    const inexistente = await t.app.inject({
      method: 'POST',
      url: '/auth/login',
      payload: { email: 'ninguem@x.com', senha: 'errada123456' },
    });
    expect(errada.statusCode).toBe(401);
    expect(inexistente.statusCode).toBe(401);
    expect(errada.json().mensagem).toBe(inexistente.json().mensagem);
  });

  it('nunca devolve o hash da senha', async () => {
    const u = await t.novoUsuario();
    const me = await t.app.inject({ method: 'GET', url: '/me', headers: u.auth });
    expect(me.statusCode).toBe(200);
    expect(me.body).not.toMatch(/argon|senha/i);
  });

  it('exige token e recusa token adulterado', async () => {
    expect((await t.app.inject({ method: 'GET', url: '/me' })).statusCode).toBe(401);
    const u = await t.novoUsuario();
    const adulterado = u.tokens.accessToken.slice(0, -3) + 'abc';
    expect((await t.app.inject({ method: 'GET', url: '/me', headers: { authorization: `Bearer ${adulterado}` } })).statusCode).toBe(401);
  });

  it('rotaciona o refresh token e derruba a família se um token antigo for reusado', async () => {
    const u = await t.novoUsuario();
    const r1 = await t.app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: u.tokens.refreshToken } });
    expect(r1.statusCode).toBe(200);
    const novo = r1.json().refreshToken as string;
    expect(novo).not.toBe(u.tokens.refreshToken);
    // reuso do antigo = suspeita de roubo
    const reuso = await t.app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: u.tokens.refreshToken } });
    expect(reuso.statusCode).toBe(401);
    // e o novo também caiu
    const depois = await t.app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: novo } });
    expect(depois.statusCode).toBe(401);
  });

  it('bloqueia a conta depois de 5 senhas erradas, mesmo com a senha certa', async () => {
    const u = await t.novoUsuario();
    for (let i = 0; i < 5; i++) {
      await t.app.inject({ method: 'POST', url: '/auth/login', payload: { email: u.email, senha: 'errada123456' } });
    }
    const certa = await t.app.inject({ method: 'POST', url: '/auth/login', payload: { email: u.email, senha: u.senha } });
    expect(certa.statusCode).toBe(429);
  });

  it('logout revoga o refresh token', async () => {
    const u = await t.novoUsuario();
    const out = await t.app.inject({
      method: 'POST',
      url: '/auth/logout',
      headers: u.auth,
      payload: { refreshToken: u.tokens.refreshToken },
    });
    expect(out.statusCode).toBe(204);
    const r = await t.app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: u.tokens.refreshToken } });
    expect(r.statusCode).toBe(401);
  });

  it('trocar a senha derruba as outras sessões', async () => {
    const u = await t.novoUsuario();
    const troca = await t.app.inject({
      method: 'POST',
      url: '/me/password',
      headers: u.auth,
      payload: { senhaAtual: u.senha, novaSenha: 'outraSenha456' },
    });
    expect(troca.statusCode).toBe(204);
    const r = await t.app.inject({ method: 'POST', url: '/auth/refresh', payload: { refreshToken: u.tokens.refreshToken } });
    expect(r.statusCode).toBe(401);
    const login = await t.app.inject({ method: 'POST', url: '/auth/login', payload: { email: u.email, senha: 'outraSenha456' } });
    expect(login.statusCode).toBe(200);
  });

  it('cadastro fechado recusa novos usuários', async () => {
    const fechado = await montar({ REGISTRATION_OPEN: 'false' });
    const r = await fechado.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { nome: 'X Y', email: 'a@b.com', senha: 'senhaForte123' },
    });
    expect(r.statusCode).toBe(403);
    await fechado.fechar();
  });
});

describe('segurança geral', () => {
  it('manda cabeçalhos de segurança e esconde detalhes de erro', async () => {
    const r = await t.app.inject({ method: 'GET', url: '/health' });
    expect(r.statusCode).toBe(200);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['content-security-policy']).toContain("default-src 'none'");
    const json = await t.app.inject({
      method: 'POST',
      url: '/auth/login',
      headers: { 'content-type': 'application/json' },
      payload: '{quebrado',
    });
    expect(json.statusCode).toBe(400);
    expect(json.body).not.toMatch(/stack|at /);
  });

  it('limita tentativas de login por IP', async () => {
    const limitado = await montar({ AUTH_RATE_LIMIT: '3' });
    const codigos: number[] = [];
    for (let i = 0; i < 5; i++) {
      const r = await limitado.app.inject({ method: 'POST', url: '/auth/login', payload: { email: 'a@b.com', senha: 'x' } });
      codigos.push(r.statusCode);
    }
    expect(codigos.slice(0, 3)).toEqual([401, 401, 401]);
    expect(codigos.at(-1)).toBe(429);
    await limitado.fechar();
  });

  it('CORS libera só o app desktop', async () => {
    const ok = await t.app.inject({ method: 'GET', url: '/health', headers: { origin: 'app://radar' } });
    expect(ok.headers['access-control-allow-origin']).toBe('app://radar');
    const outro = await t.app.inject({ method: 'GET', url: '/health', headers: { origin: 'https://site-malicioso.com' } });
    expect(outro.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('rota inexistente devolve 404 no formato padrão', async () => {
    const r = await t.app.inject({ method: 'GET', url: '/nada' });
    expect(r.statusCode).toBe(404);
    expect(r.json()).toHaveProperty('erro', 'NAO_ENCONTRADO');
  });
});

describe('OpenAPI (usado pela análise dinâmica)', () => {
  it('lista as rotas fora de produção', async () => {
    const r = await t.app.inject({ method: 'GET', url: '/openapi.json' });
    expect(r.statusCode).toBe(200);
    const caminhos = Object.keys(r.json().paths);
    expect(caminhos).toEqual(expect.arrayContaining(['/auth/login', '/portfolio', '/favorites/{id}', '/market/quotes']));
  });
});

describe('documentos legais', () => {
  it('registra o aceite dos termos com a versão e mostra o contato do operador', async () => {
    const { auditoria } = await import('../src/db/schema.js');
    const { eq } = await import('drizzle-orm');
    const comContato = await montar({ CONTATO_PRIVACIDADE: 'privacidade@exemplo.com' });
    const r = await comContato.app.inject({
      method: 'POST',
      url: '/auth/register',
      payload: { nome: 'Ana Lima', email: 'ana@exemplo.com', senha: 'senhaForte123', aceiteTermos: true },
    });
    expect(r.statusCode).toBe(201);
    const [ev] = await comContato.ctx.db.select().from(auditoria).where(eq(auditoria.acao, 'cadastro'));
    expect(JSON.stringify(ev!.detalhes)).toContain('2026-12-16');
    expect((await comContato.app.inject({ method: 'GET', url: '/health' })).json().contato).toBe('privacidade@exemplo.com');
    await comContato.fechar();
  });
});
