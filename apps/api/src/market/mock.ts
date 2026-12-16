// Dados de mercado simulados e determinísticos, para desenvolvimento e testes sem internet.
import type { Cotacao, Fundamentos, IndicadorEconomico, PontoHistorico } from '@radar/shared';
import type { FonteIndicadores, FonteMercado, Periodo, ResultadoBusca } from './provider.js';

const CATALOGO: Record<string, { nome: string; preco: number; tipo: string; lpa?: number; vpa?: number; div?: number; roe?: number }> = {
  PETR4: { nome: 'Petrobras PN', preco: 38.5, tipo: 'acao', lpa: 7.1, vpa: 31, div: 5.2, roe: 0.24 },
  VALE3: { nome: 'Vale ON', preco: 61.2, tipo: 'acao', lpa: 6.3, vpa: 45, div: 4.1, roe: 0.14 },
  ITUB4: { nome: 'Itaú Unibanco PN', preco: 36.9, tipo: 'acao', lpa: 4.2, vpa: 21, div: 2.3, roe: 0.21 },
  WEGE3: { nome: 'WEG ON', preco: 52.1, tipo: 'acao', lpa: 1.6, vpa: 6.1, div: 0.6, roe: 0.31 },
  HGLG11: { nome: 'CSHG Logística FII', preco: 158.3, tipo: 'fii', vpa: 162, div: 13.2 },
  MXRF11: { nome: 'Maxi Renda FII', preco: 9.6, tipo: 'fii', vpa: 9.9, div: 1.18 },
  BOVA11: { nome: 'iShares Ibovespa ETF', preco: 128.4, tipo: 'etf' },
  '^BVSP': { nome: 'Ibovespa', preco: 131200, tipo: 'indice' },
  IFIX: { nome: 'IFIX', preco: 3350, tipo: 'indice' },
};

const DIAS: Record<Periodo, number> = { '1mo': 22, '3mo': 64, '6mo': 126, '1y': 252, '2y': 504, '5y': 1260 };

function semente(texto: string): number {
  let h = 2166136261;
  for (const c of texto) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** Gerador pseudoaleatório determinístico (mulberry32). */
function aleatorio(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class FonteSimulada implements FonteMercado, FonteIndicadores {
  nome = 'simulado';
  /** Permite os testes mudarem o preço e disparar alertas. */
  readonly ajustes = new Map<string, { preco?: number; variacaoDia?: number }>();

  async cotacoes(tickers: string[]): Promise<Cotacao[]> {
    return tickers
      .filter((t) => CATALOGO[t])
      .map((t) => {
        const base = CATALOGO[t]!;
        const ajuste = this.ajustes.get(t) ?? {};
        const variacao = ajuste.variacaoDia ?? ((semente(t + new Date().toISOString().slice(0, 10)) % 600) - 300) / 100;
        return {
          ticker: t,
          nome: base.nome,
          preco: ajuste.preco ?? base.preco,
          variacaoDia: variacao,
          abertura: base.preco,
          maxima: base.preco * 1.02,
          minima: base.preco * 0.98,
          volume: 1_000_000,
          moeda: 'BRL',
          atualizadoEm: new Date().toISOString(),
          fonte: this.nome,
        };
      });
  }

  async historico(ticker: string, periodo: Periodo): Promise<PontoHistorico[]> {
    const base = CATALOGO[ticker];
    if (!base) return [];
    const n = DIAS[periodo];
    const rand = aleatorio(semente(ticker));
    const precos: number[] = [];
    let p = base.preco * 0.85;
    for (let i = 0; i < n; i++) {
      p *= 1 + (rand() - 0.48) * 0.03;
      precos.push(Math.round(p * 100) / 100);
    }
    // Ajusta a série para terminar no preço atual (coerente com a cotação)
    const fator = base.preco / precos.at(-1)!;
    const hoje = Date.now();
    return precos.map((p, i) => ({
      data: new Date(hoje - (n - 1 - i) * 86400000).toISOString(),
      fechamento: Math.round(p * fator * 100) / 100,
    }));
  }

  async fundamentos(ticker: string): Promise<Fundamentos | null> {
    const b = CATALOGO[ticker];
    if (!b) return null;
    return { ticker, lpa: b.lpa ?? null, vpa: b.vpa ?? null, dividendos12m: b.div ?? null, roe: b.roe ?? null, setor: null };
  }

  async buscar(termo: string): Promise<ResultadoBusca[]> {
    const t = termo.toUpperCase();
    return Object.entries(CATALOGO)
      .filter(([codigo, d]) => codigo.includes(t) || d.nome.toUpperCase().includes(t))
      .map(([ticker, d]) => ({ ticker, nome: d.nome, tipo: d.tipo }));
  }

  async indicadores(): Promise<IndicadorEconomico[]> {
    const data = new Date().toISOString();
    return [
      { codigo: 'selic', nome: 'Selic (meta, % a.a.)', valor: 14.25, data },
      { codigo: 'cdi', nome: 'CDI (% a.a.)', valor: 14.15, data },
      { codigo: 'ipca', nome: 'IPCA (12 meses, %)', valor: 4.6, data },
      { codigo: 'dolar', nome: 'Dólar (PTAX venda, R$)', valor: 5.42, data },
    ];
  }
}
