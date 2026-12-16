// Indicadores econômicos do Banco Central (SGS), API pública e gratuita.
import type { IndicadorEconomico } from '@radar/shared';
import { buscarJson, emLotes, type FonteIndicadores } from './provider.js';

const SERIES: { codigo: IndicadorEconomico['codigo']; serie: number; nome: string }[] = [
  { codigo: 'selic', serie: 432, nome: 'Selic (meta, % a.a.)' },
  { codigo: 'cdi', serie: 4389, nome: 'CDI (% a.a.)' },
  { codigo: 'ipca', serie: 13522, nome: 'IPCA (12 meses, %)' },
  { codigo: 'dolar', serie: 1, nome: 'Dólar (PTAX venda, R$)' },
];

/** "15/12/2026" -> ISO */
function dataBcb(texto: string): string {
  const [d, m, a] = texto.split('/');
  return new Date(`${a}-${m}-${d}T12:00:00-03:00`).toISOString();
}

export class FonteBcb implements FonteIndicadores {
  constructor(private readonly fetcher: typeof fetch = fetch) {}

  async indicadores(): Promise<IndicadorEconomico[]> {
    const resultados = await emLotes(SERIES, 4, async (s) => {
      const json = (await buscarJson(
        `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${s.serie}/dados/ultimos/1?formato=json`,
        this.fetcher,
      )) as { data: string; valor: string }[];
      const ultimo = json.at(-1);
      if (!ultimo) throw new Error(`Série ${s.serie} vazia`);
      return { codigo: s.codigo, nome: s.nome, valor: Number(ultimo.valor.replace(',', '.')), data: dataBcb(ultimo.data) };
    });
    const ok = resultados.filter((r) => r.status === 'fulfilled').map((r) => (r as PromiseFulfilledResult<IndicadorEconomico>).value);
    if (ok.length === 0) throw new Error('Banco Central indisponível');
    return ok;
  }
}
