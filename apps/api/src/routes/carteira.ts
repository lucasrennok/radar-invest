// Carteira: posições com quantidade e preço médio. Só registro e análise; nada é negociado.
import { ajustePosicaoSchema, operacaoCarteiraSchema, precoMedio, resumirCarteira, type Posicao } from '@radar/shared';
import { and, count, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Contexto } from '../contexto.js';
import { posicoes } from '../db/schema.js';
import { invalido, naoEncontrado } from '../lib/erros.js';
import { validar } from '../lib/validar.js';

const LIMITE_POSICOES = 300;
const idSchema = z.object({ id: z.uuid('Id inválido.') });

export const paraPosicao = (p: typeof posicoes.$inferSelect): Posicao => ({
  id: p.id,
  ticker: p.ticker,
  tipo: p.tipo as Posicao['tipo'],
  quantidade: p.quantidade,
  precoMedio: p.precoMedio,
  dividendYield: p.dividendYield,
  atualizadoEm: p.atualizadoEm.toISOString(),
});

export async function rotasCarteira(app: FastifyInstance, ctx: Contexto): Promise<void> {
  const { db, mercado } = ctx;
  app.addHook('preHandler', app.autenticar);

  const daSessao = (usuarioId: string, id: string) => and(eq(posicoes.id, id), eq(posicoes.usuarioId, usuarioId));

  /** Posições + cotações + resumo (resultado, alocação, renda estimada). */
  app.get('/portfolio', async (req) => {
    const lista = (await db.select().from(posicoes).where(eq(posicoes.usuarioId, req.sessao!.usuarioId))).map(paraPosicao);
    const cotacoes = lista.length ? await mercado.cotacoes(lista.map((p) => p.ticker)).catch(() => []) : [];
    return { posicoes: lista, resumo: resumirCarteira(lista, cotacoes), aviso: 'Valores estimados com cotações que podem ter atraso.' };
  });

  /** Registra uma compra: cria a posição ou recalcula o preço médio. */
  app.post('/portfolio', async (req, reply) => {
    const op = validar(operacaoCarteiraSchema, req.body);
    const usuarioId = req.sessao!.usuarioId;
    const [atual] = await db
      .select()
      .from(posicoes)
      .where(and(eq(posicoes.usuarioId, usuarioId), eq(posicoes.ticker, op.ticker)));
    if (atual) {
      const [p] = await db
        .update(posicoes)
        .set({
          quantidade: atual.quantidade + op.quantidade,
          precoMedio: precoMedio(atual.quantidade, atual.precoMedio, op.quantidade, op.preco),
          dividendYield: op.dividendYield ?? atual.dividendYield,
          atualizadoEm: new Date(),
        })
        .where(eq(posicoes.id, atual.id))
        .returning();
      return paraPosicao(p!);
    }
    const [{ total } = { total: 0 }] = await db.select({ total: count() }).from(posicoes).where(eq(posicoes.usuarioId, usuarioId));
    if (total >= LIMITE_POSICOES) throw invalido(`Limite de ${LIMITE_POSICOES} ativos na carteira.`);
    const [p] = await db
      .insert(posicoes)
      .values({
        usuarioId,
        ticker: op.ticker,
        tipo: op.tipo,
        quantidade: op.quantidade,
        precoMedio: op.preco,
        dividendYield: op.dividendYield ?? null,
      })
      .returning();
    return reply.code(201).send(paraPosicao(p!));
  });

  /** Ajuste direto ou venda. Vender tudo remove a posição. */
  app.patch('/portfolio/:id', async (req, reply) => {
    const { id } = validar(idSchema, req.params);
    const dados = validar(ajustePosicaoSchema, req.body);
    const usuarioId = req.sessao!.usuarioId;
    const [atual] = await db.select().from(posicoes).where(daSessao(usuarioId, id));
    if (!atual) throw naoEncontrado('Posição não encontrada.');
    let quantidade = dados.quantidade ?? atual.quantidade;
    if (dados.vender) {
      if (dados.vender > quantidade + 1e-9) throw invalido(`Você só tem ${quantidade} de ${atual.ticker}.`);
      quantidade -= dados.vender;
      if (quantidade < 1e-9) {
        await db.delete(posicoes).where(eq(posicoes.id, id));
        return reply.code(204).send();
      }
    }
    const [p] = await db
      .update(posicoes)
      .set({
        quantidade,
        precoMedio: dados.precoMedio ?? atual.precoMedio,
        dividendYield: dados.dividendYield === undefined ? atual.dividendYield : dados.dividendYield,
        atualizadoEm: new Date(),
      })
      .where(eq(posicoes.id, id))
      .returning();
    return paraPosicao(p!);
  });

  app.delete('/portfolio/:id', async (req, reply) => {
    const { id } = validar(idSchema, req.params);
    const apagados = await db.delete(posicoes).where(daSessao(req.sessao!.usuarioId, id)).returning({ id: posicoes.id });
    if (apagados.length === 0) throw naoEncontrado('Posição não encontrada.');
    return reply.code(204).send();
  });
}
