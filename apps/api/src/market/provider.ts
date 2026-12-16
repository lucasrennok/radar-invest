import type { Cotacao, Fundamentos, IndicadorEconomico, PontoHistorico } from '@radar/shared';

export type Periodo = '1mo' | '3mo' | '6mo' | '1y' | '2y' | '5y';
export const periodos: Periodo[] = ['1mo', '3mo', '6mo', '1y', '2y', '5y'];

export interface ResultadoBusca {
  ticker: string;
  nome: string;
  tipo: string;
}

/** Fonte de dados de mercado. Trocar de fornecedor é só implementar esta interface. */
export interface FonteMercado {
  nome: string;
  cotacoes(tickers: string[]): Promise<Cotacao[]>;
  historico(ticker: string, periodo: Periodo): Promise<PontoHistorico[]>;
  fundamentos(ticker: string): Promise<Fundamentos | null>;
  buscar(termo: string): Promise<ResultadoBusca[]>;
}

export interface FonteIndicadores {
  indicadores(): Promise<IndicadorEconomico[]>;
}

export async function buscarJson(url: string, fetcher: typeof fetch = fetch, timeoutMs = 10000): Promise<unknown> {
  const resposta = await fetcher(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: 'application/json', 'User-Agent': 'RadarInvest/0.1' },
  });
  if (!resposta.ok) throw new Error(`HTTP ${resposta.status} em ${new URL(url).host}`);
  return resposta.json();
}

/** Roda tarefas com no máximo n ao mesmo tempo (para não estourar limites das APIs gratuitas). */
export async function emLotes<T, R>(itens: T[], n: number, tarefa: (item: T) => Promise<R>): Promise<PromiseSettledResult<R>[]> {
  const resultados: PromiseSettledResult<R>[] = new Array(itens.length);
  let proximo = 0;
  const trabalhadores = Array.from({ length: Math.min(n, itens.length) }, async () => {
    while (proximo < itens.length) {
      const i = proximo++;
      try {
        resultados[i] = { status: 'fulfilled', value: await tarefa(itens[i]!) };
      } catch (reason) {
        resultados[i] = { status: 'rejected', reason };
      }
    }
  });
  await Promise.all(trabalhadores);
  return resultados;
}
