// Análise dinâmica local: ataca todas as rotas do OpenAPI com entradas maliciosas e malformadas.
// Nenhuma pode responder 500 (erro não tratado) nem vazar detalhes internos.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { montar } from './ajuda.js';

let t: Awaited<ReturnType<typeof montar>>;
let auth: Record<string, string>;
beforeAll(async () => {
  t = await montar();
  await t.novoUsuario('Admin'); // o primeiro vira admin
  auth = (await t.novoUsuario('Alvo')).auth; // o fuzzing usa uma conta comum
});
afterAll(() => t.fechar());

const valoresRuins: unknown[] = [
  "' OR 1=1 --",
  "'; DROP TABLE usuarios; --",
  '<script>alert(1)</script>',
  '../../../../etc/passwd',
  '%00',
  '𝕏'.repeat(5000),
  -1,
  0,
  1e308,
  -1e308,
  Number.MAX_SAFE_INTEGER,
  true,
  null,
  [],
  {},
  { $ne: null },
  { __proto__: { admin: true } },
];
const paramsRuins = ["'%20OR%201=1", '..%2F..%2Fetc%2Fpasswd', '00000000-0000-0000-0000-000000000000', 'A'.repeat(300), '%3Cscript%3E'];

function corposPara(): unknown[] {
  const campos = [
    'ticker',
    'email',
    'senha',
    'nome',
    'quantidade',
    'preco',
    'valor',
    'condicao',
    'nota',
    'refreshToken',
    'pushToken',
    'plataforma',
    'ids',
    'vender',
    'ativo',
    'tipo',
    'senhaAtual',
    'novaSenha',
    'dividendYield',
    'papel',
    'desativado',
  ];
  const corpos: unknown[] = [{}, [], 'texto', null];
  for (const v of valoresRuins) corpos.push(Object.fromEntries(campos.map((c) => [c, v])));
  return corpos;
}

describe('fuzzing de todas as rotas', () => {
  it('nenhuma rota quebra (500) com entrada maliciosa', async () => {
    const spec = (await t.app.inject({ method: 'GET', url: '/openapi.json' })).json() as { paths: Record<string, Record<string, unknown>> };
    const falhas: string[] = [];
    let chamadas = 0;
    for (const [caminho, metodos] of Object.entries(spec.paths)) {
      if (caminho === '/ws') continue; // WebSocket tem teste próprio
      for (const metodo of Object.keys(metodos)) {
        const urls = caminho.includes('{') ? paramsRuins.map((p) => caminho.replace(/\{[^}]+\}/g, p)) : [caminho];
        for (const base of urls) {
          const consultas = ['', `?tickers=${encodeURIComponent("PETR4','x")}&q=%27&range=../&page=-1&ticker=%3Cx%3E`];
          for (const q of consultas) {
            const corpos = metodo === 'get' ? [undefined] : corposPara();
            for (const corpo of corpos) {
              if (caminho === '/me' && metodo === 'delete') continue; // apagaria o usuário do teste
              const r = await t.app.inject({
                method: metodo.toUpperCase() as 'GET',
                url: base + q,
                headers: { ...auth, ...(corpo === undefined ? {} : { 'content-type': 'application/json' }) },
                payload: corpo === undefined ? undefined : JSON.stringify(corpo),
              });
              chamadas++;
              if (r.statusCode >= 500 || /at .+\.(ts|js):\d+|stack|SQLSTATE|syntax error at/i.test(r.body)) {
                falhas.push(
                  `${metodo.toUpperCase()} ${base}${q} ${JSON.stringify(corpo)?.slice(0, 60)} → ${r.statusCode} ${r.body.slice(0, 120)}`,
                );
              }
            }
          }
        }
      }
    }
    expect(falhas, falhas.slice(0, 10).join('\n')).toEqual([]);
    expect(chamadas).toBeGreaterThan(500);
  }, 120_000);

  it('o usuário continua comum depois de tentar poluir o protótipo', async () => {
    const me = (await t.app.inject({ method: 'GET', url: '/me', headers: auth })).json();
    expect(me.papel).toBe('usuario');
    expect(({} as Record<string, unknown>).admin).toBeUndefined();
    // e as rotas de admin seguem fechadas
    expect((await t.app.inject({ method: 'GET', url: '/admin/stats', headers: auth })).statusCode).toBe(403);
  });
});
