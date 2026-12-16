import { anualParaMensal, arredondar } from './taxas.js';

export interface EntradaJurosCompostos {
  valorInicial: number;
  aporteMensal: number;
  taxaAnual: number;
  meses: number;
}

export interface ResultadoJurosCompostos {
  totalInvestido: number;
  valorFinal: number;
  juros: number;
  evolucao: { mes: number; investido: number; total: number; juros: number }[];
}

/** Juros compostos com aportes no fim de cada mês. */
export function jurosCompostos(e: EntradaJurosCompostos): ResultadoJurosCompostos {
  if (e.meses < 1 || e.meses > 1200 || e.valorInicial < 0 || e.aporteMensal < 0) {
    throw new RangeError('Use valores positivos e prazo entre 1 e 1200 meses.');
  }
  const i = anualParaMensal(e.taxaAnual);
  let total = e.valorInicial;
  let investido = e.valorInicial;
  const evolucao = [{ mes: 0, investido, total, juros: 0 }];
  for (let m = 1; m <= e.meses; m++) {
    total = total * (1 + i) + e.aporteMensal;
    investido += e.aporteMensal;
    evolucao.push({ mes: m, investido: arredondar(investido), total: arredondar(total), juros: arredondar(total - investido) });
  }
  return { totalInvestido: arredondar(investido), valorFinal: arredondar(total), juros: arredondar(total - investido), evolucao };
}

export interface EntradaProjecaoAcao {
  preco: number;
  quantidade: number;
  /** Dividend yield anual (0.08 = 8%). */
  dividendYield: number;
  /** Valorização anual esperada da cota/ação (0.05 = 5%). */
  valorizacaoAnual: number;
  aporteMensal: number;
  meses: number;
  reinvestirDividendos: boolean;
}

export interface ResultadoProjecaoAcao {
  quantidadeFinal: number;
  patrimonioFinal: number;
  totalInvestido: number;
  dividendosRecebidos: number;
  rendaMensalFinal: number;
  evolucao: { mes: number; patrimonio: number; quantidade: number; dividendosMes: number }[];
}

/**
 * Projeção de uma carteira de ações ou FIIs com aportes, valorização e dividendos.
 * Dividendos e valorização são estimativas: o mercado não garante rentabilidade passada.
 */
export function projetarRendaVariavel(e: EntradaProjecaoAcao): ResultadoProjecaoAcao {
  if (e.preco <= 0 || e.quantidade < 0 || e.meses < 1 || e.meses > 1200) {
    throw new RangeError('Preço precisa ser positivo e o prazo entre 1 e 1200 meses.');
  }
  const valorizacaoMes = anualParaMensal(e.valorizacaoAnual);
  const dyMes = e.dividendYield / 12;
  let preco = e.preco;
  let quantidade = e.quantidade;
  let caixa = 0;
  let investido = e.preco * e.quantidade;
  let dividendos = 0;
  let dividendosMes = 0;
  const evolucao: ResultadoProjecaoAcao['evolucao'] = [];
  for (let m = 1; m <= e.meses; m++) {
    dividendosMes = quantidade * preco * dyMes;
    dividendos += dividendosMes;
    caixa += e.aporteMensal + (e.reinvestirDividendos ? dividendosMes : 0);
    investido += e.aporteMensal;
    const novas = Math.floor(caixa / preco);
    quantidade += novas;
    caixa -= novas * preco;
    preco *= 1 + valorizacaoMes;
    evolucao.push({ mes: m, patrimonio: arredondar(quantidade * preco + caixa), quantidade, dividendosMes: arredondar(dividendosMes) });
  }
  return {
    quantidadeFinal: quantidade,
    patrimonioFinal: arredondar(quantidade * preco + caixa),
    totalInvestido: arredondar(investido),
    dividendosRecebidos: arredondar(dividendos),
    rendaMensalFinal: arredondar(quantidade * preco * dyMes),
    evolucao,
  };
}

/** Preço teto pelo método Bazin: dividendos por ação / rendimento mínimo desejado (padrão 6%). */
export function precoTetoBazin(dividendosPorAcao12m: number, rendimentoMinimo = 0.06): number {
  if (rendimentoMinimo <= 0) throw new RangeError('O rendimento mínimo precisa ser positivo.');
  return arredondar(dividendosPorAcao12m / rendimentoMinimo);
}

/** Valor justo pela fórmula de Graham: raiz(22,5 × LPA × VPA). Sem sentido para LPA ou VPA negativos. */
export function valorJustoGraham(lpa: number, vpa: number): number | null {
  if (lpa <= 0 || vpa <= 0) return null;
  return arredondar(Math.sqrt(22.5 * lpa * vpa));
}

/** "Número mágico" de um FII: quantas cotas para o rendimento mensal comprar uma cota nova. */
export function numeroMagico(precoCota: number, rendimentoMensalPorCota: number): number | null {
  if (rendimentoMensalPorCota <= 0 || precoCota <= 0) return null;
  return Math.ceil(precoCota / rendimentoMensalPorCota);
}

/** Preço médio depois de uma nova compra. */
export function precoMedio(quantidadeAtual: number, precoMedioAtual: number, quantidadeNova: number, precoNovo: number): number {
  const total = quantidadeAtual + quantidadeNova;
  if (total <= 0) return 0;
  return arredondar((quantidadeAtual * precoMedioAtual + quantidadeNova * precoNovo) / total, 4);
}
