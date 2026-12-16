// Cotações da B3 pela brapi.dev (plano gratuito: crie um token em https://brapi.dev).
import type { Cotacao, Fundamentos, PontoHistorico } from '@radar/shared';
import { buscarJson, emLotes, type FonteMercado, type Periodo, type ResultadoBusca } from './provider.js';

const BASE = 'https://brapi.dev/api';

interface BrapiCotacao {
  symbol: string;
  shortName?: string;
  longName?: string;
  currency?: string;
  regularMarketPrice?: number;
  regularMarketChangePercent?: number;
  regularMarketOpen?: number;
  regularMarketDayHigh?: number;
  regularMarketDayLow?: number;
  regularMarketVolume?: number;
  regularMarketTime?: string;
  earningsPerShare?: number | null;
  historicalDataPrice?: { date: number; close: number | null }[];
  dividendsData?: { cashDividends?: { rate?: number; paymentDate?: string }[] };
  defaultKeyStatistics?: { bookValue?: number | null; returnOnEquity?: number | null } | null;
  summaryProfile?: { sector?: string | null } | null;
}

export function converterCotacao(c: BrapiCotacao): Cotacao | null {
  if (typeof c.regularMarketPrice !== 'number') return null;
  return {
    ticker: c.symbol,
    nome: c.longName || c.shortName || c.symbol,
    preco: c.regularMarketPrice,
    variacaoDia: c.regularMarketChangePercent ?? 0,
    abertura: c.regularMarketOpen ?? null,
    maxima: c.regularMarketDayHigh ?? null,
    minima: c.regularMarketDayLow ?? null,
    volume: c.regularMarketVolume ?? null,
    moeda: c.currency ?? 'BRL',
    atualizadoEm: c.regularMarketTime ?? new Date().toISOString(),
    fonte: 'brapi',
  };
}

export function converterHistorico(c: BrapiCotacao): PontoHistorico[] {
  return (c.historicalDataPrice ?? [])
    .filter((p): p is { date: number; close: number } => typeof p.close === 'number' && p.close > 0)
    .map((p) => ({ data: new Date(p.date * 1000).toISOString(), fechamento: p.close }))
    .sort((a, b) => a.data.localeCompare(b.data));
}

export function converterFundamentos(c: BrapiCotacao): Fundamentos {
  const umAno = Date.now() - 365 * 86400000;
  const dividendos = (c.dividendsData?.cashDividends ?? [])
    .filter((d) => d.paymentDate && new Date(d.paymentDate).getTime() >= umAno)
    .reduce((soma, d) => soma + (d.rate ?? 0), 0);
  return {
    ticker: c.symbol,
    lpa: c.earningsPerShare ?? null,
    vpa: c.defaultKeyStatistics?.bookValue ?? null,
    dividendos12m: dividendos > 0 ? dividendos : null,
    roe: c.defaultKeyStatistics?.returnOnEquity ?? null,
    setor: c.summaryProfile?.sector ?? null,
  };
}

export class FonteBrapi implements FonteMercado {
  nome = 'brapi';

  constructor(
    private readonly token: string,
    private readonly fetcher: typeof fetch = fetch,
  ) {}

  private url(caminho: string, params: Record<string, string> = {}): string {
    const url = new URL(`${BASE}${caminho}`);
    for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
    if (this.token) url.searchParams.set('token', this.token);
    return url.toString();
  }

  private async cotacaoBruta(ticker: string, params: Record<string, string> = {}): Promise<BrapiCotacao | null> {
    const json = (await buscarJson(this.url(`/quote/${encodeURIComponent(ticker)}`, params), this.fetcher)) as {
      results?: BrapiCotacao[];
    };
    return json.results?.[0] ?? null;
  }

  async cotacoes(tickers: string[]): Promise<Cotacao[]> {
    // O plano gratuito aceita um ativo por requisição.
    const resultados = await emLotes(tickers, 4, (t) => this.cotacaoBruta(t));
    const cotacoes: Cotacao[] = [];
    for (const r of resultados) {
      const c = r.status === 'fulfilled' && r.value ? converterCotacao(r.value) : null;
      if (c) cotacoes.push(c);
    }
    if (cotacoes.length === 0 && tickers.length > 0 && resultados.every((r) => r.status === 'rejected')) {
      throw (resultados[0] as PromiseRejectedResult).reason;
    }
    return cotacoes;
  }

  async historico(ticker: string, periodo: Periodo): Promise<PontoHistorico[]> {
    const c = await this.cotacaoBruta(ticker, { range: periodo, interval: '1d' });
    return c ? converterHistorico(c) : [];
  }

  async fundamentos(ticker: string): Promise<Fundamentos | null> {
    const c = await this.cotacaoBruta(ticker, { fundamental: 'true', dividends: 'true', modules: 'defaultKeyStatistics,summaryProfile' });
    return c ? converterFundamentos(c) : null;
  }

  async buscar(termo: string): Promise<ResultadoBusca[]> {
    const json = (await buscarJson(this.url('/quote/list', { search: termo, limit: '15' }), this.fetcher)) as {
      stocks?: { stock: string; name?: string; type?: string }[];
    };
    return (json.stocks ?? []).map((s) => ({
      ticker: s.stock,
      nome: s.name ?? s.stock,
      tipo: s.type === 'fund' ? 'fii' : s.type === 'bdr' ? 'bdr' : 'acao',
    }));
  }
}
