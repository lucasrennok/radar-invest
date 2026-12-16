import { randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { alertaDisparou, mensagemDoAlerta } from '../src/jobs/alertas.js';
import { CacheTtl } from '../src/lib/cache.js';
import { Cifra } from '../src/lib/cifra.js';
import { converterCotacao, converterHistorico, FonteBrapi } from '../src/market/brapi.js';
import { FonteBcb } from '../src/market/bcb.js';
import { lerRss } from '../src/news/noticias.js';

const chave = () => randomBytes(32).toString('base64');

describe('Cifra (AES-256-GCM)', () => {
  it('cifra e decifra, e cada cifragem é diferente', () => {
    const c = new Cifra(chave());
    const a = c.cifrar('segredo');
    expect(a).not.toBe(c.cifrar('segredo'));
    expect(c.decifrar(a)).toBe('segredo');
  });
  it('detecta adulteração', () => {
    const c = new Cifra(chave());
    const partes = c.cifrar('segredo').split('.');
    partes[3] = Buffer.from('outra coisa').toString('base64url');
    expect(() => c.decifrar(partes.join('.'))).toThrow();
  });
  it('lê dados da chave anterior durante a troca de chave', () => {
    const velha = chave();
    const antigo = new Cifra(velha).cifrar('dado');
    const nova = new Cifra(chave(), velha);
    expect(nova.decifrar(antigo)).toBe('dado');
  });
});

describe('CacheTtl', () => {
  it('compartilha buscas simultâneas e serve o valor antigo quando a fonte falha', async () => {
    vi.useFakeTimers();
    const cache = new CacheTtl<number>(1000);
    const buscar = vi.fn().mockResolvedValue(1);
    await Promise.all([cache.obter('a', buscar), cache.obter('a', buscar)]);
    expect(buscar).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(2000);
    expect(await cache.obter('a', () => Promise.reject(new Error('caiu')))).toBe(1);
    vi.useRealTimers();
  });
});

describe('alertas', () => {
  const c = {
    ticker: 'PETR4',
    nome: '',
    preco: 30,
    variacaoDia: -3,
    abertura: null,
    maxima: null,
    minima: null,
    volume: null,
    moeda: 'BRL',
    atualizadoEm: '',
    fonte: '',
  };
  it('avalia as condições', () => {
    expect(alertaDisparou('preco_abaixo', 31, c)).toBe(true);
    expect(alertaDisparou('preco_acima', 31, c)).toBe(false);
    expect(alertaDisparou('variacao_dia_abaixo', -2, c)).toBe(true);
    expect(alertaDisparou('variacao_dia_acima', 1, c)).toBe(false);
  });
  it('monta mensagens legíveis', () => {
    expect(mensagemDoAlerta('preco_abaixo', 31, c).titulo).toContain('PETR4');
  });
});

describe('brapi', () => {
  it('converte cotação e histórico, ignorando pontos sem preço', () => {
    expect(converterCotacao({ symbol: 'PETR4' })).toBeNull();
    expect(converterCotacao({ symbol: 'PETR4', regularMarketPrice: 38, regularMarketChangePercent: 1.2 })).toMatchObject({
      preco: 38,
      variacaoDia: 1.2,
    });
    const h = converterHistorico({
      symbol: 'X',
      historicalDataPrice: [
        { date: 1700000000, close: 10 },
        { date: 1600000000, close: 9 },
        { date: 1650000000, close: null },
      ],
    });
    expect(h.map((p) => p.fechamento)).toEqual([9, 10]);
  });
  it('envia o token e trata falha de rede', async () => {
    const urls: string[] = [];
    const ok = (async (url: string) => {
      urls.push(url);
      return new Response(JSON.stringify({ results: [{ symbol: 'VALE3', regularMarketPrice: 60 }] }));
    }) as unknown as typeof fetch;
    const fonte = new FonteBrapi('meu-token', ok);
    expect((await fonte.cotacoes(['VALE3']))[0]!.preco).toBe(60);
    expect(urls[0]).toContain('token=meu-token');
    const falha = new FonteBrapi('', (async () => new Response('x', { status: 500 })) as unknown as typeof fetch);
    await expect(falha.cotacoes(['VALE3'])).rejects.toThrow();
  });
});

describe('Banco Central', () => {
  it('lê as séries do SGS', async () => {
    const f = (async () => new Response(JSON.stringify([{ data: '13/12/2026', valor: '14,25' }]))) as unknown as typeof fetch;
    const ind = await new FonteBcb(f).indicadores();
    expect(ind).toHaveLength(4);
    expect(ind[0]!.valor).toBe(14.25);
  });
});

describe('RSS', () => {
  it('extrai manchetes, fonte, tickers e descarta links perigosos', () => {
    const xml = `<?xml version="1.0"?><rss><channel>
      <item><title>Petrobras (PETR4) dispara após lucro recorde - Valor</title><link>https://exemplo.com/a</link><pubDate>Mon, 14 Dec 2026 10:00:00 GMT</pubDate></item>
      <item><title>Golpe</title><link>javascript:alert(1)</link></item>
    </channel></rss>`;
    const n = lerRss(xml, 'Google Notícias');
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({
      titulo: 'Petrobras (PETR4) dispara após lucro recorde',
      fonte: 'Valor',
      tickers: ['PETR4'],
      sentimento: 'positivo',
    });
  });
});
