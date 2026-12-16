/** Alíquota do IR sobre o rendimento de renda fixa (tabela regressiva), pelo número de dias corridos. */
export function aliquotaIR(dias: number): number {
  if (dias <= 180) return 0.225;
  if (dias <= 360) return 0.2;
  if (dias <= 720) return 0.175;
  return 0.15;
}

/** Tabela regressiva do IOF para resgates antes de 30 dias (percentual do rendimento). */
const TABELA_IOF = [96, 93, 90, 86, 83, 80, 76, 73, 70, 66, 63, 60, 56, 53, 50, 46, 43, 40, 36, 33, 30, 26, 23, 20, 16, 13, 10, 6, 3, 0];

/** Alíquota do IOF sobre o rendimento. A partir do 30º dia é zero. */
export function aliquotaIOF(dias: number): number {
  if (dias >= 30) return 0;
  const indice = Math.max(1, Math.floor(dias)) - 1;
  return (TABELA_IOF[indice] ?? 0) / 100;
}
