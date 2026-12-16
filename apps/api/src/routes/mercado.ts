import { tickerSchema } from '@radar/shared';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Contexto } from '../contexto.js';
import { naoEncontrado } from '../lib/erros.js';
import { validar } from '../lib/validar.js';
import { periodos } from '../market/provider.js';

export async function rotasMercado(app: FastifyInstance, ctx: Contexto): Promise<void> {
  const { mercado, noticias } = ctx;
  app.addHook('preHandler', app.autenticar);

  app.get('/market/quotes', async (req) => {
    const { tickers } = validar(
      z.object({
        tickers: z
          .string()
          .transform((s) => s.split(',').filter(Boolean))
          .pipe(z.array(tickerSchema).min(1, 'Informe ao menos um ativo.').max(50, 'No máximo 50 ativos por vez.')),
      }),
      req.query,
    );
    return mercado.cotacoes(tickers);
  });

  app.get('/market/history/:ticker', async (req) => {
    const { ticker } = validar(z.object({ ticker: tickerSchema }), req.params);
    const { range } = validar(z.object({ range: z.enum(periodos).default('1y') }), req.query);
    return mercado.historico(ticker, range);
  });

  app.get('/market/analysis/:ticker', async (req) => {
    const { ticker } = validar(z.object({ ticker: tickerSchema }), req.params);
    const analise = await mercado.analise(ticker);
    if (!analise) throw naoEncontrado(`Não encontrei cotação para ${ticker}.`);
    return analise;
  });

  app.get('/market/search', async (req) => {
    const { q } = validar(z.object({ q: z.string().trim().min(2, 'Digite pelo menos 2 letras.').max(40) }), req.query);
    return mercado.buscar(q);
  });

  app.get('/market/indicators', async () => mercado.indicadores());

  /** Visão geral para o painel: índices, indicadores e maiores altas/baixas de uma cesta conhecida. */
  app.get('/market/overview', async () => {
    const cesta = [
      'PETR4',
      'VALE3',
      'ITUB4',
      'BBDC4',
      'BBAS3',
      'WEGE3',
      'ABEV3',
      'B3SA3',
      'MGLU3',
      'RENT3',
      'SUZB3',
      'PRIO3',
      'HGLG11',
      'MXRF11',
      'KNRI11',
      'XPML11',
    ];
    const [indices, cotacoes, indicadores] = await Promise.all([
      mercado.cotacoes(['^BVSP', 'IFIX']).catch(() => []),
      mercado.cotacoes(cesta).catch(() => []),
      mercado.indicadores().catch(() => []),
    ]);
    const ordenadas = [...cotacoes].sort((a, b) => b.variacaoDia - a.variacaoDia);
    return {
      indices,
      indicadores,
      altas: ordenadas.filter((c) => c.variacaoDia > 0).slice(0, 5),
      baixas: ordenadas
        .filter((c) => c.variacaoDia < 0)
        .reverse()
        .slice(0, 5),
      fonte: mercado.nomeFonte,
    };
  });

  app.get('/news', async (req) => {
    const { ticker } = validar(z.object({ ticker: tickerSchema.optional() }), req.query);
    try {
      return await noticias.buscar(ticker);
    } catch {
      return { noticias: [], tendencias: [], aviso: 'Notícias indisponíveis no momento.' };
    }
  });
}
