import type { Cotacao, Posicao } from '../types.js';

export interface LinhaCarteira {
  ticker: string;
  tipo: Posicao['tipo'];
  quantidade: number;
  precoMedio: number;
  precoAtual: number | null;
  investido: number;
  valorAtual: number;
  resultado: number;
  /** Resultado em %, sobre o investido. */
  resultadoPct: number;
  variacaoDia: number | null;
  /** Peso no valor total da carteira, em %. */
  peso: number;
  rendaMensalEstimada: number;
}

export interface ResumoCarteira {
  linhas: LinhaCarteira[];
  investido: number;
  valorAtual: number;
  resultado: number;
  resultadoPct: number;
  /** Quanto a carteira variou hoje, em R$. */
  variacaoDiaValor: number;
  variacaoDiaPct: number;
  alocacao: { tipo: Posicao['tipo']; valor: number; peso: number }[];
  rendaMensalEstimada: number;
  /** Maior peso de um único ativo (risco de concentração), em %. */
  maiorConcentracao: { ticker: string; peso: number } | null;
}

/**
 * Consolida a carteira com as cotações do momento. Sem cotação, o ativo entra pelo preço médio
 * (valor atual = investido), para não distorcer o total.
 */
export function resumirCarteira(posicoes: Posicao[], cotacoes: Cotacao[]): ResumoCarteira {
  const porTicker = new Map(cotacoes.map((c) => [c.ticker, c]));
  const base = posicoes.map((p) => {
    const c = porTicker.get(p.ticker);
    const precoAtual = c?.preco ?? null;
    const investido = p.quantidade * p.precoMedio;
    const valorAtual = p.quantidade * (precoAtual ?? p.precoMedio);
    const variacaoDia = c?.variacaoDia ?? null;
    // valor de ontem = hoje / (1 + var)
    const variacaoDiaValor = variacaoDia == null ? 0 : valorAtual - valorAtual / (1 + variacaoDia / 100);
    const rendaMensalEstimada = p.dividendYield ? (valorAtual * p.dividendYield) / 12 : 0;
    return { p, precoAtual, investido, valorAtual, variacaoDia, variacaoDiaValor, rendaMensalEstimada };
  });
  const investido = base.reduce((s, b) => s + b.investido, 0);
  const valorAtual = base.reduce((s, b) => s + b.valorAtual, 0);
  const variacaoDiaValor = base.reduce((s, b) => s + b.variacaoDiaValor, 0);
  const peso = (v: number) => (valorAtual > 0 ? (v / valorAtual) * 100 : 0);

  const linhas: LinhaCarteira[] = base
    .map((b) => ({
      ticker: b.p.ticker,
      tipo: b.p.tipo,
      quantidade: b.p.quantidade,
      precoMedio: b.p.precoMedio,
      precoAtual: b.precoAtual,
      investido: b.investido,
      valorAtual: b.valorAtual,
      resultado: b.valorAtual - b.investido,
      resultadoPct: b.investido > 0 ? ((b.valorAtual - b.investido) / b.investido) * 100 : 0,
      variacaoDia: b.variacaoDia,
      peso: peso(b.valorAtual),
      rendaMensalEstimada: b.rendaMensalEstimada,
    }))
    .sort((a, b) => b.valorAtual - a.valorAtual);

  const porTipo = new Map<Posicao['tipo'], number>();
  for (const l of linhas) porTipo.set(l.tipo, (porTipo.get(l.tipo) ?? 0) + l.valorAtual);
  const valorOntem = valorAtual - variacaoDiaValor;

  return {
    linhas,
    investido,
    valorAtual,
    resultado: valorAtual - investido,
    resultadoPct: investido > 0 ? ((valorAtual - investido) / investido) * 100 : 0,
    variacaoDiaValor,
    variacaoDiaPct: valorOntem > 0 ? (variacaoDiaValor / valorOntem) * 100 : 0,
    alocacao: [...porTipo.entries()].map(([tipo, valor]) => ({ tipo, valor, peso: peso(valor) })).sort((a, b) => b.valor - a.valor),
    rendaMensalEstimada: base.reduce((s, b) => s + b.rendaMensalEstimada, 0),
    maiorConcentracao: linhas[0] ? { ticker: linhas[0].ticker, peso: linhas[0].peso } : null,
  };
}
