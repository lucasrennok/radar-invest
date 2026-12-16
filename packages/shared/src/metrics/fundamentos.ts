/** Indicadores fundamentalistas e leitura simples deles. Não é recomendação de investimento. */

export interface DadosFundamentalistas {
  preco: number;
  lpa?: number | null; // lucro por ação
  vpa?: number | null; // valor patrimonial por ação
  dividendos12m?: number | null; // por ação
  roe?: number | null; // 0.15 = 15%
  margemLiquida?: number | null;
  dividaLiquidaEbitda?: number | null;
  tipo?: 'acao' | 'fii';
}

export interface IndicadoresCalculados {
  pl: number | null;
  pvp: number | null;
  dividendYield: number | null;
  roe: number | null;
  pontosDeAtencao: string[];
  pontosPositivos: string[];
}

const div = (a: number | null | undefined, b: number | null | undefined): number | null =>
  a == null || b == null || b === 0 ? null : a / b;

export function calcularIndicadores(d: DadosFundamentalistas): IndicadoresCalculados {
  const pl = d.lpa && d.lpa > 0 ? div(d.preco, d.lpa) : null;
  const pvp = div(d.preco, d.vpa);
  const dy = div(d.dividendos12m, d.preco);
  const atencao: string[] = [];
  const positivos: string[] = [];

  if (d.lpa != null && d.lpa <= 0) atencao.push('Empresa com prejuízo nos últimos 12 meses (P/L sem sentido).');
  if (pl !== null && pl > 25) atencao.push('P/L alto: o mercado já paga caro pelo lucro atual.');
  if (pl !== null && pl > 0 && pl < 6) positivos.push('P/L baixo em relação à média histórica do mercado.');
  if (pvp !== null && d.tipo === 'fii') {
    if (pvp < 0.95) positivos.push('FII negociado abaixo do valor patrimonial.');
    if (pvp > 1.1) atencao.push('FII negociado acima do valor patrimonial.');
  }
  if (dy !== null && dy > 0.15) atencao.push('Dividend yield muito alto: confira se não foi um pagamento extraordinário.');
  if (dy !== null && dy >= 0.06 && dy <= 0.15) positivos.push('Bom histórico de proventos no período.');
  if (d.roe != null && d.roe >= 0.15) positivos.push('ROE acima de 15%: boa rentabilidade sobre o patrimônio.');
  if (d.roe != null && d.roe < 0.05) atencao.push('ROE baixo.');
  if (d.dividaLiquidaEbitda != null && d.dividaLiquidaEbitda > 3) atencao.push('Dívida líquida maior que 3× o EBITDA.');
  if (d.margemLiquida != null && d.margemLiquida < 0) atencao.push('Margem líquida negativa.');

  return { pl, pvp, dividendYield: dy, roe: d.roe ?? null, pontosDeAtencao: atencao, pontosPositivos: positivos };
}
