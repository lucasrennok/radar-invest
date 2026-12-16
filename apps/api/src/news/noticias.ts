// Notícias de mercado por RSS (Google Notícias e InfoMoney), com sentimento e termos em alta.
import { sentimentoDaManchete, termosEmAlta, type Noticia } from '@radar/shared';
import { XMLParser } from 'fast-xml-parser';
import { CacheTtl } from '../lib/cache.js';

const parser = new XMLParser({ ignoreAttributes: false, processEntities: true, htmlEntities: true });
const REGEX_TICKER = /\b[A-Z]{4}(?:3|4|5|6|11)\b/g;

interface ItemRss {
  title?: string;
  link?: string;
  pubDate?: string;
  source?: string | { '#text'?: string };
}

function texto(valor: unknown): string {
  if (typeof valor === 'string') return valor;
  if (valor && typeof valor === 'object' && '#text' in valor) return String((valor as { '#text': unknown })['#text']);
  return '';
}

/** Só links http(s): evita "javascript:" e afins vindos do feed. */
function linkSeguro(link: string): string | null {
  try {
    const url = new URL(link);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

export function lerRss(xml: string, fontePadrao: string): Noticia[] {
  const dados = parser.parse(xml) as { rss?: { channel?: { item?: ItemRss | ItemRss[] } } };
  const itens = dados.rss?.channel?.item;
  const lista = Array.isArray(itens) ? itens : itens ? [itens] : [];
  const noticias: Noticia[] = [];
  for (const item of lista) {
    let titulo = texto(item.title).trim();
    const link = linkSeguro(texto(item.link).trim());
    if (!titulo || !link) continue;
    let fonte = texto(item.source).trim() || fontePadrao;
    // O Google Notícias põe " - Fonte" no fim do título
    const traco = titulo.lastIndexOf(' - ');
    if (fontePadrao === 'Google Notícias' && traco > 0) {
      fonte = titulo.slice(traco + 3);
      titulo = titulo.slice(0, traco);
    }
    const data = item.pubDate ? new Date(item.pubDate) : null;
    noticias.push({
      titulo: titulo.slice(0, 300),
      link,
      fonte: fonte.slice(0, 80),
      publicadaEm: data && !Number.isNaN(data.getTime()) ? data.toISOString() : null,
      sentimento: sentimentoDaManchete(titulo).sentimento,
      tickers: [...new Set(titulo.match(REGEX_TICKER) ?? [])],
    });
  }
  return noticias;
}

export class ServicoNoticias {
  private readonly cache = new CacheTtl<Noticia[]>(15 * 60_000);

  constructor(private readonly fetcher: typeof fetch = fetch) {}

  private async feed(url: string, fonte: string): Promise<Noticia[]> {
    const resposta = await this.fetcher(url, {
      signal: AbortSignal.timeout(10000),
      headers: { 'User-Agent': 'RadarInvest/0.1', Accept: 'application/rss+xml, application/xml' },
    });
    if (!resposta.ok) throw new Error(`HTTP ${resposta.status}`);
    const xml = await resposta.text();
    if (xml.length > 2_000_000) throw new Error('Feed grande demais');
    return lerRss(xml, fonte);
  }

  async buscar(ticker?: string): Promise<{ noticias: Noticia[]; tendencias: { termo: string; vezes: number }[] }> {
    const chave = ticker ?? '_mercado';
    const noticias = await this.cache.obter(chave, async () => {
      const consulta = ticker ? `${ticker} ações` : 'ibovespa mercado financeiro';
      const urls: [string, string][] = [
        [`https://news.google.com/rss/search?q=${encodeURIComponent(consulta)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`, 'Google Notícias'],
      ];
      if (!ticker) urls.push(['https://www.infomoney.com.br/mercados/feed/', 'InfoMoney']);
      const resultados = await Promise.allSettled(urls.map(([u, f]) => this.feed(u, f)));
      const todas = resultados.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
      if (todas.length === 0 && resultados.every((r) => r.status === 'rejected')) throw new Error('Feeds indisponíveis');
      const vistos = new Set<string>();
      return todas
        .filter((n) => (vistos.has(n.titulo) ? false : (vistos.add(n.titulo), true)))
        .sort((a, b) => (b.publicadaEm ?? '').localeCompare(a.publicadaEm ?? ''))
        .slice(0, 40);
    });
    return { noticias, tendencias: termosEmAlta(noticias.map((n) => n.titulo)) };
  }
}
