import {
  calcularIndicadores,
  resumoTecnico,
  type Cotacao,
  type Fundamentos,
  type IndicadorEconomico,
  type PontoHistorico,
} from '@radar/shared';
import { CacheTtl } from '../lib/cache.js';
import { indisponivel } from '../lib/erros.js';
import type { FonteIndicadores, FonteMercado, Periodo, ResultadoBusca } from './provider.js';

/** Camada de mercado com cache: protege os limites das APIs gratuitas e serve o último dado bom se a fonte cair. */
export class ServicoMercado {
  private readonly cacheCotacao = new CacheTtl<Cotacao | null>(60_000);
  private readonly cacheHistorico = new CacheTtl<PontoHistorico[]>(60 * 60_000);
  private readonly cacheFundamentos = new CacheTtl<Fundamentos | null>(6 * 60 * 60_000);
  private readonly cacheIndicadores = new CacheTtl<IndicadorEconomico[]>(6 * 60 * 60_000);
  private readonly cacheBusca = new CacheTtl<ResultadoBusca[]>(24 * 60 * 60_000);

  constructor(
    private readonly fonte: FonteMercado,
    private readonly fonteIndicadores: FonteIndicadores,
  ) {}

  get nomeFonte(): string {
    return this.fonte.nome;
  }

  async cotacoes(tickers: string[]): Promise<Cotacao[]> {
    const unicos = [...new Set(tickers)];
    const faltando = unicos.filter((t) => this.cacheCotacao.get(t) === undefined);
    if (faltando.length) {
      try {
        const novas = await this.fonte.cotacoes(faltando);
        const porTicker = new Map(novas.map((c) => [c.ticker, c]));
        for (const t of faltando) this.cacheCotacao.set(t, porTicker.get(t) ?? null);
      } catch {
        if (faltando.every((t) => this.cacheCotacao.antigo(t) === undefined)) throw indisponivel();
      }
    }
    return unicos.map((t) => this.cacheCotacao.get(t) ?? this.cacheCotacao.antigo(t) ?? null).filter((c): c is Cotacao => c !== null);
  }

  historico(ticker: string, periodo: Periodo): Promise<PontoHistorico[]> {
    return this.cacheHistorico
      .obter(`${ticker}:${periodo}`, () => this.fonte.historico(ticker, periodo))
      .catch(() => {
        throw indisponivel();
      });
  }

  fundamentos(ticker: string): Promise<Fundamentos | null> {
    return this.cacheFundamentos.obter(ticker, () => this.fonte.fundamentos(ticker)).catch(() => null);
  }

  indicadores(): Promise<IndicadorEconomico[]> {
    return this.cacheIndicadores
      .obter('todos', () => this.fonteIndicadores.indicadores())
      .catch(() => {
        throw indisponivel();
      });
  }

  buscar(termo: string): Promise<ResultadoBusca[]> {
    return this.cacheBusca
      .obter(termo.toUpperCase(), () => this.fonte.buscar(termo))
      .catch(() => {
        throw indisponivel();
      });
  }

  /** Análise completa: cotação, fundamentos e resumo técnico de um ano. */
  async analise(ticker: string) {
    const [cotacoes, historico, fundamentos, indicadores] = await Promise.all([
      this.cotacoes([ticker]),
      this.historico(ticker, '1y').catch(() => [] as PontoHistorico[]),
      this.fundamentos(ticker),
      this.indicadores().catch(() => [] as IndicadorEconomico[]),
    ]);
    const cotacao = cotacoes[0];
    if (!cotacao) return null;
    const cdi = (indicadores.find((i) => i.codigo === 'cdi')?.valor ?? 0) / 100;
    const precos = historico.map((p) => p.fechamento);
    return {
      cotacao,
      fundamentos,
      tecnico: resumoTecnico(precos, cdi),
      indicadores: calcularIndicadores({
        preco: cotacao.preco,
        lpa: fundamentos?.lpa,
        vpa: fundamentos?.vpa,
        dividendos12m: fundamentos?.dividendos12m,
        roe: fundamentos?.roe,
        tipo: /11$/.test(ticker) ? 'fii' : 'acao',
      }),
      aviso: 'Informações educativas. Não é recomendação de compra ou venda.',
    };
  }

  limparCache(): void {
    for (const c of [this.cacheCotacao, this.cacheHistorico, this.cacheFundamentos, this.cacheIndicadores, this.cacheBusca]) c.limpar();
  }
}
