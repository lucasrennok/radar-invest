import { aliquotaIOF, aliquotaIR } from './impostos.js';
import { anualParaMensal, arredondar } from './taxas.js';

export type TipoRendaFixa = 'pos_cdi' | 'pre' | 'ipca' | 'poupanca';

export interface EntradaRendaFixa {
  valorInicial: number;
  aporteMensal?: number;
  meses: number;
  tipo: TipoRendaFixa;
  /**
   * pos_cdi: percentual do CDI (1.1 = 110% do CDI)
   * pre: taxa anual (0.13 = 13% a.a.)
   * ipca: spread anual sobre o IPCA (0.06 = IPCA + 6%)
   * poupanca: ignorado
   */
  taxa: number;
  cdiAnual: number;
  ipcaAnual?: number;
  selicAnual?: number;
  /** LCI, LCA, CRI, CRA, debêntures incentivadas e poupança não pagam IR. */
  isentoIR?: boolean;
}

export interface PontoEvolucao {
  mes: number;
  investido: number;
  bruto: number;
}

export interface ResultadoRendaFixa {
  totalInvestido: number;
  valorBruto: number;
  rendimentoBruto: number;
  impostoRenda: number;
  iof: number;
  valorLiquido: number;
  rendimentoLiquido: number;
  rentabilidadeLiquida: number;
  taxaMensalBruta: number;
  evolucao: PontoEvolucao[];
}

/** Taxa anual bruta do título conforme o tipo. */
export function taxaAnualDoTitulo(e: EntradaRendaFixa): number {
  switch (e.tipo) {
    case 'pos_cdi':
      // % do CDI aplicado à taxa diária, como os bancos fazem
      return Math.pow(1 + (Math.pow(1 + e.cdiAnual, 1 / 252) - 1) * e.taxa, 252) - 1;
    case 'pre':
      return e.taxa;
    case 'ipca':
      return (1 + (e.ipcaAnual ?? 0)) * (1 + e.taxa) - 1;
    case 'poupanca': {
      const selic = e.selicAnual ?? e.cdiAnual;
      // Regra atual: 0,5% a.m. se Selic > 8,5% a.a.; senão 70% da Selic (TR desconsiderada)
      return selic > 0.085 ? Math.pow(1.005, 12) - 1 : selic * 0.7;
    }
  }
}

function validar(e: EntradaRendaFixa): void {
  if (!(e.valorInicial >= 0) || !(e.meses >= 1) || !Number.isFinite(e.taxa)) {
    throw new RangeError('Valores inválidos: use valor inicial >= 0, meses >= 1 e uma taxa numérica.');
  }
  if ((e.aporteMensal ?? 0) < 0) throw new RangeError('O aporte mensal não pode ser negativo.');
  if (e.meses > 1200) throw new RangeError('O prazo máximo é de 100 anos.');
}

/**
 * Simula um investimento de renda fixa com aportes mensais.
 * Cada aporte tem o próprio prazo para o IR (tabela regressiva) e o IOF, como na prática.
 */
export function simularRendaFixa(e: EntradaRendaFixa): ResultadoRendaFixa {
  validar(e);
  const taxaMensal = anualParaMensal(taxaAnualDoTitulo(e));
  const isento = e.isentoIR || e.tipo === 'poupanca';
  const aportes: { valor: number; mes: number }[] = [];
  if (e.valorInicial > 0) aportes.push({ valor: e.valorInicial, mes: 0 });
  for (let m = 1; m < e.meses; m++) if (e.aporteMensal) aportes.push({ valor: e.aporteMensal, mes: m });

  let bruto = 0;
  let investido = 0;
  let ir = 0;
  let iof = 0;
  for (const aporte of aportes) {
    const mesesAplicado = e.meses - aporte.mes;
    const final = aporte.valor * Math.pow(1 + taxaMensal, mesesAplicado);
    const rendimento = final - aporte.valor;
    const dias = Math.round(mesesAplicado * 30.4375); // dias corridos médios do mês
    const iofAporte = rendimento * aliquotaIOF(dias);
    const irAporte = isento ? 0 : (rendimento - iofAporte) * aliquotaIR(dias);
    bruto += final;
    investido += aporte.valor;
    iof += iofAporte;
    ir += irAporte;
  }

  const evolucao: PontoEvolucao[] = [];
  let saldo = e.valorInicial;
  let totalAportado = e.valorInicial;
  evolucao.push({ mes: 0, investido: arredondar(totalAportado), bruto: arredondar(saldo) });
  for (let m = 1; m <= e.meses; m++) {
    saldo *= 1 + taxaMensal;
    if (m < e.meses && e.aporteMensal) {
      saldo += e.aporteMensal;
      totalAportado += e.aporteMensal;
    }
    evolucao.push({ mes: m, investido: arredondar(totalAportado), bruto: arredondar(saldo) });
  }

  const liquido = bruto - ir - iof;
  return {
    totalInvestido: arredondar(investido),
    valorBruto: arredondar(bruto),
    rendimentoBruto: arredondar(bruto - investido),
    impostoRenda: arredondar(ir),
    iof: arredondar(iof),
    valorLiquido: arredondar(liquido),
    rendimentoLiquido: arredondar(liquido - investido),
    rentabilidadeLiquida: investido > 0 ? arredondar((liquido - investido) / investido, 6) : 0,
    taxaMensalBruta: arredondar(taxaMensal, 8),
    evolucao,
  };
}

/** Compara vários títulos com o mesmo valor e prazo e ordena pelo valor líquido. */
export function compararRendaFixa(
  base: Omit<EntradaRendaFixa, 'tipo' | 'taxa' | 'isentoIR'>,
  opcoes: { nome: string; tipo: TipoRendaFixa; taxa: number; isentoIR?: boolean }[],
): { nome: string; resultado: ResultadoRendaFixa }[] {
  return opcoes
    .map((o) => ({ nome: o.nome, resultado: simularRendaFixa({ ...base, ...o }) }))
    .sort((a, b) => b.resultado.valorLiquido - a.resultado.valorLiquido);
}

/** Taxa de um título isento que equivale a uma taxa tributada, para o mesmo prazo. */
export function taxaEquivalenteIsenta(taxaTributada: number, dias: number): number {
  return taxaTributada * (1 - aliquotaIR(dias));
}
