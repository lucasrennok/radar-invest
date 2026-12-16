/** Converte taxa anual (0.12 = 12% a.a.) em mensal equivalente. */
export function anualParaMensal(anual: number): number {
  return Math.pow(1 + anual, 1 / 12) - 1;
}

/** Converte taxa mensal em anual equivalente. */
export function mensalParaAnual(mensal: number): number {
  return Math.pow(1 + mensal, 12) - 1;
}

/** Converte taxa anual em diária, em dias úteis (base 252). */
export function anualParaDiaria252(anual: number): number {
  return Math.pow(1 + anual, 1 / 252) - 1;
}

/** Taxa real descontando a inflação (equação de Fisher). */
export function taxaReal(nominal: number, inflacao: number): number {
  return (1 + nominal) / (1 + inflacao) - 1;
}

export function arredondar(valor: number, casas = 2): number {
  const fator = 10 ** casas;
  return Math.round((valor + Number.EPSILON) * fator) / fator;
}
