const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const numero = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 });

export function formatarReais(valor: number | null | undefined): string {
  return valor == null || !Number.isFinite(valor) ? '—' : reais.format(valor);
}

export function formatarPercentual(valor: number | null | undefined, casas = 2, jaEmPercentual = false): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  const v = jaEmPercentual ? valor : valor * 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(casas).replace('.', ',')}%`;
}

export function formatarNumero(valor: number | null | undefined): string {
  return valor == null || !Number.isFinite(valor) ? '—' : numero.format(valor);
}

export function formatarCompacto(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  return new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 }).format(valor);
}
