/** Indicadores calculados a partir da série de preços de fechamento (mais antigo primeiro). */

function media(valores: number[]): number {
  return valores.reduce((a, b) => a + b, 0) / (valores.length || 1);
}

function desvioPadrao(valores: number[]): number {
  if (valores.length < 2) return 0;
  const m = media(valores);
  return Math.sqrt(valores.reduce((s, v) => s + (v - m) ** 2, 0) / (valores.length - 1));
}

export function retornosDiarios(precos: number[]): number[] {
  const r: number[] = [];
  for (let i = 1; i < precos.length; i++) {
    const anterior = precos[i - 1]!;
    if (anterior > 0) r.push(precos[i]! / anterior - 1);
  }
  return r;
}

export function retornoAcumulado(precos: number[]): number {
  if (precos.length < 2 || precos[0]! <= 0) return 0;
  return precos.at(-1)! / precos[0]! - 1;
}

/** Volatilidade anualizada (desvio padrão dos retornos log diários × raiz de 252). */
export function volatilidadeAnual(precos: number[]): number {
  const logs: number[] = [];
  for (let i = 1; i < precos.length; i++) {
    if (precos[i - 1]! > 0 && precos[i]! > 0) logs.push(Math.log(precos[i]! / precos[i - 1]!));
  }
  return desvioPadrao(logs) * Math.sqrt(252);
}

/** Maior queda do topo ao fundo no período (valor negativo, ex.: -0.35 = -35%). */
export function drawdownMaximo(precos: number[]): number {
  let topo = -Infinity;
  let pior = 0;
  for (const p of precos) {
    topo = Math.max(topo, p);
    if (topo > 0) pior = Math.min(pior, p / topo - 1);
  }
  return pior;
}

/** Média móvel simples dos últimos n preços (null se não houver dados suficientes). */
export function mediaMovel(precos: number[], n: number): number | null {
  if (n <= 0 || precos.length < n) return null;
  return media(precos.slice(-n));
}

/** Série completa da média móvel simples (null nos primeiros n-1 pontos). */
export function serieMediaMovel(precos: number[], n: number): (number | null)[] {
  return precos.map((_, i) => (i + 1 < n ? null : media(precos.slice(i + 1 - n, i + 1))));
}

/** Média móvel exponencial. */
export function mediaMovelExponencial(precos: number[], n: number): number | null {
  if (n <= 0 || precos.length < n) return null;
  const k = 2 / (n + 1);
  let ema = media(precos.slice(0, n));
  for (const p of precos.slice(n)) ema = p * k + ema * (1 - k);
  return ema;
}

/** IFR/RSI de Wilder (0 a 100). Acima de 70 costuma indicar sobrecompra; abaixo de 30, sobrevenda. */
export function rsi(precos: number[], periodo = 14): number | null {
  if (precos.length <= periodo) return null;
  let ganhos = 0;
  let perdas = 0;
  for (let i = 1; i <= periodo; i++) {
    const d = precos[i]! - precos[i - 1]!;
    if (d >= 0) ganhos += d;
    else perdas -= d;
  }
  let mediaGanho = ganhos / periodo;
  let mediaPerda = perdas / periodo;
  for (let i = periodo + 1; i < precos.length; i++) {
    const d = precos[i]! - precos[i - 1]!;
    mediaGanho = (mediaGanho * (periodo - 1) + Math.max(d, 0)) / periodo;
    mediaPerda = (mediaPerda * (periodo - 1) + Math.max(-d, 0)) / periodo;
  }
  if (mediaPerda === 0) return 100;
  return 100 - 100 / (1 + mediaGanho / mediaPerda);
}

/** Índice de Sharpe anualizado, usando a taxa livre de risco anual (ex.: CDI). */
export function sharpe(precos: number[], livreDeRiscoAnual: number): number | null {
  const r = retornosDiarios(precos);
  if (r.length < 20) return null;
  const rfDia = Math.pow(1 + livreDeRiscoAnual, 1 / 252) - 1;
  const excesso = r.map((x) => x - rfDia);
  const dp = desvioPadrao(excesso);
  if (dp === 0) return null;
  return (media(excesso) / dp) * Math.sqrt(252);
}

/** Beta do ativo em relação a um índice (séries alinhadas por data, mesmo tamanho). */
export function beta(precosAtivo: number[], precosIndice: number[]): number | null {
  const n = Math.min(precosAtivo.length, precosIndice.length);
  const a = retornosDiarios(precosAtivo.slice(-n));
  const b = retornosDiarios(precosIndice.slice(-n));
  if (a.length < 20) return null;
  const ma = media(a);
  const mb = media(b);
  let cov = 0;
  let varB = 0;
  for (let i = 0; i < a.length; i++) {
    cov += (a[i]! - ma) * (b[i]! - mb);
    varB += (b[i]! - mb) ** 2;
  }
  return varB === 0 ? null : cov / varB;
}

export interface ResumoTecnico {
  ultimoPreco: number | null;
  retornoPeriodo: number;
  volatilidadeAnual: number;
  drawdownMaximo: number;
  mm20: number | null;
  mm50: number | null;
  mm200: number | null;
  rsi14: number | null;
  sharpe: number | null;
  tendencia: 'alta' | 'baixa' | 'lateral' | 'indefinida';
}

/** Resumo técnico com tendência simples pelo cruzamento de médias. */
export function resumoTecnico(precos: number[], livreDeRiscoAnual = 0): ResumoTecnico {
  const mm20 = mediaMovel(precos, 20);
  const mm50 = mediaMovel(precos, 50);
  const ultimo = precos.at(-1) ?? null;
  let tendencia: ResumoTecnico['tendencia'] = 'indefinida';
  if (ultimo !== null && mm20 !== null && mm50 !== null) {
    const distancia = Math.abs(mm20 / mm50 - 1);
    if (distancia < 0.01) tendencia = 'lateral';
    else tendencia = mm20 > mm50 && ultimo > mm20 * 0.98 ? 'alta' : mm20 < mm50 ? 'baixa' : 'lateral';
  }
  return {
    ultimoPreco: ultimo,
    retornoPeriodo: retornoAcumulado(precos),
    volatilidadeAnual: volatilidadeAnual(precos),
    drawdownMaximo: drawdownMaximo(precos),
    mm20,
    mm50,
    mm200: mediaMovel(precos, 200),
    rsi14: rsi(precos, 14),
    sharpe: sharpe(precos, livreDeRiscoAnual),
    tendencia,
  };
}
