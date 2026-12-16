// Formatação de números no idioma escolhido. Os valores são sempre em reais (B3); só muda a escrita.
export type Idioma = 'pt' | 'en';
const LOCALES: Record<Idioma, string> = { pt: 'pt-BR', en: 'en-US' };

let locale = LOCALES.pt;
let reais = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' });
let numero = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });

/** Troca o idioma usado por todas as funções de formatação. */
export function definirIdiomaFormatacao(idioma: Idioma): void {
  locale = LOCALES[idioma] ?? LOCALES.pt;
  reais = new Intl.NumberFormat(locale, { style: 'currency', currency: 'BRL' });
  numero = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
}

export function localeAtual(): string {
  return locale;
}

export function formatarReais(valor: number | null | undefined): string {
  return valor == null || !Number.isFinite(valor) ? '—' : reais.format(valor);
}

export function formatarPercentual(valor: number | null | undefined, casas = 2, jaEmPercentual = false): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  const v = jaEmPercentual ? valor : valor * 100;
  const texto = new Intl.NumberFormat(locale, { minimumFractionDigits: casas, maximumFractionDigits: casas }).format(v);
  return `${v > 0 ? '+' : ''}${texto}%`;
}

export function formatarNumero(valor: number | null | undefined): string {
  return valor == null || !Number.isFinite(valor) ? '—' : numero.format(valor);
}

export function formatarCompacto(valor: number | null | undefined): string {
  if (valor == null || !Number.isFinite(valor)) return '—';
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(valor);
}

export function formatarData(iso: string | null | undefined, comHora = false): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return comHora ? d.toLocaleString(locale, { dateStyle: 'short', timeStyle: 'short' }) : d.toLocaleDateString(locale);
}
