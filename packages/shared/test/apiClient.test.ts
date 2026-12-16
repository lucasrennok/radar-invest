import { describe, expect, it, vi } from 'vitest';
import { ApiError, RadarApi, type Tokens } from '../src/index.js';

function criar(
  rotas: (url: string, init: RequestInit) => Response | Promise<Response>,
  inicial: Tokens | null = { accessToken: 'velho', refreshToken: 'r1', expiraEm: 0 },
) {
  let tokens = inicial;
  const expirou = vi.fn();
  const fetch = vi.fn(async (url: string, init: RequestInit) => rotas(url, init)) as unknown as typeof globalThis.fetch;
  const api = new RadarApi({
    baseUrl: 'https://api.teste/',
    lerTokens: async () => tokens,
    salvarTokens: async (t) => {
      tokens = t;
    },
    fetch,
    aoExpirarSessao: expirou,
  });
  return { api, fetch: fetch as unknown as ReturnType<typeof vi.fn>, tokens: () => tokens, expirou };
}
const json = (status: number, corpo: unknown) => new Response(JSON.stringify(corpo), { status });

describe('RadarApi', () => {
  it('renova o token sozinho quando recebe 401 e repete a chamada', async () => {
    const c = criar((url, init) => {
      const auth = (init.headers as Record<string, string>).Authorization;
      if (url.endsWith('/auth/refresh')) return json(200, { accessToken: 'novo', refreshToken: 'r2', expiraEm: 0 });
      return auth === 'Bearer novo' ? json(200, { id: '1' }) : json(401, { erro: 'NAO_AUTORIZADO', mensagem: 'expirou' });
    });
    expect(await c.api.eu()).toEqual({ id: '1' });
    expect(c.tokens()?.refreshToken).toBe('r2');
  });

  it('várias chamadas ao mesmo tempo fazem um refresh só', async () => {
    let refreshes = 0;
    const c = criar((url, init) => {
      if (url.endsWith('/auth/refresh')) {
        refreshes++;
        return json(200, { accessToken: 'novo', refreshToken: 'r2', expiraEm: 0 });
      }
      return (init.headers as Record<string, string>).Authorization === 'Bearer novo' ? json(200, []) : json(401, {});
    });
    await Promise.all([c.api.favoritos(), c.api.alertas(), c.api.indicadores()]);
    expect(refreshes).toBe(1);
  });

  it('refresh recusado encerra a sessão; falha de rede não', async () => {
    const recusado = criar((url) => (url.endsWith('/auth/refresh') ? json(401, { erro: 'NAO_AUTORIZADO', mensagem: 'x' }) : json(401, {})));
    await expect(recusado.api.eu()).rejects.toBeInstanceOf(ApiError);
    expect(recusado.tokens()).toBeNull();
    expect(recusado.expirou).toHaveBeenCalled();

    const semRede = criar((url) => {
      if (url.endsWith('/auth/refresh')) throw new TypeError('fetch failed');
      return json(401, {});
    });
    await expect(semRede.api.eu()).rejects.toBeInstanceOf(ApiError);
    expect(semRede.tokens()).not.toBeNull();
    expect(semRede.expirou).not.toHaveBeenCalled();
  });

  it('monta URLs com codificação e devolve mensagens de erro da API', async () => {
    const c = criar((url) => {
      if (url.includes('/market/quotes')) {
        expect(url).toBe('https://api.teste/market/quotes?tickers=PETR4%2CVALE3');
        return json(200, []);
      }
      return json(409, { erro: 'CONFLITO', mensagem: 'PETR4 já está nos favoritos.' });
    });
    await c.api.cotacoes(['PETR4', 'VALE3']);
    await expect(c.api.adicionarFavorito({ ticker: 'PETR4' })).rejects.toMatchObject({
      status: 409,
      message: 'PETR4 já está nos favoritos.',
    });
  });

  it('a URL de tempo real usa ticket e troca http por ws', async () => {
    const c = criar(() => json(200, { ticket: 'abc' }));
    expect(await c.api.urlTempoReal()).toBe('wss://api.teste/ws?ticket=abc');
  });
});
