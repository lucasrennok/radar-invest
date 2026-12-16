// Favoritos, alertas e notificações: tudo sempre filtrado pelo dono (usuarioId da sessão).
import { alertaSchema, atualizarAlertaSchema, favoritoSchema, type Alerta, type Favorito, type Notificacao } from '@radar/shared';
import { and, count, desc, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Contexto } from '../contexto.js';
import { alertas, favoritos, notificacoes } from '../db/schema.js';
import { conflito, invalido, naoEncontrado } from '../lib/erros.js';
import { validar } from '../lib/validar.js';

const LIMITE_FAVORITOS = 200;
const LIMITE_ALERTAS = 100;
const idSchema = z.object({ id: z.uuid('Id inválido.') });

export async function rotasListas(app: FastifyInstance, ctx: Contexto): Promise<void> {
  const { db, cifra } = ctx;
  app.addHook('preHandler', app.autenticar);

  const paraFavorito = (f: typeof favoritos.$inferSelect): Favorito => ({
    id: f.id,
    ticker: f.ticker,
    tipo: f.tipo as Favorito['tipo'],
    nota: f.notaCifrada ? cifra.decifrar(f.notaCifrada) : null,
    criadoEm: f.criadoEm.toISOString(),
  });
  const paraAlerta = (a: typeof alertas.$inferSelect): Alerta => ({
    id: a.id,
    ticker: a.ticker,
    condicao: a.condicao as Alerta['condicao'],
    valor: a.valor,
    repetir: a.repetir,
    ativo: a.ativo,
    ultimoDisparoEm: a.ultimoDisparoEm?.toISOString() ?? null,
    criadoEm: a.criadoEm.toISOString(),
  });

  // ---------- favoritos
  app.get('/favorites', async (req) => {
    const lista = await db.select().from(favoritos).where(eq(favoritos.usuarioId, req.sessao!.usuarioId)).orderBy(favoritos.ticker);
    return lista.map(paraFavorito);
  });

  app.post('/favorites', async (req, reply) => {
    const dados = validar(favoritoSchema, req.body);
    const usuarioId = req.sessao!.usuarioId;
    const [{ total } = { total: 0 }] = await db.select({ total: count() }).from(favoritos).where(eq(favoritos.usuarioId, usuarioId));
    if (total >= LIMITE_FAVORITOS) throw invalido(`Limite de ${LIMITE_FAVORITOS} favoritos atingido.`);
    const [novo] = await db
      .insert(favoritos)
      .values({ usuarioId, ticker: dados.ticker, tipo: dados.tipo, notaCifrada: dados.nota ? cifra.cifrar(dados.nota) : null })
      .onConflictDoNothing()
      .returning();
    if (!novo) throw conflito(`${dados.ticker} já está nos favoritos.`);
    return reply.code(201).send(paraFavorito(novo));
  });

  app.patch('/favorites/:id', async (req) => {
    const { id } = validar(idSchema, req.params);
    const { nota } = validar(z.object({ nota: z.string().trim().max(500).nullable() }), req.body);
    const [f] = await db
      .update(favoritos)
      .set({ notaCifrada: nota ? cifra.cifrar(nota) : null })
      .where(and(eq(favoritos.id, id), eq(favoritos.usuarioId, req.sessao!.usuarioId)))
      .returning();
    if (!f) throw naoEncontrado('Favorito não encontrado.');
    return paraFavorito(f);
  });

  app.delete('/favorites/:id', async (req, reply) => {
    const { id } = validar(idSchema, req.params);
    const apagados = await db
      .delete(favoritos)
      .where(and(eq(favoritos.id, id), eq(favoritos.usuarioId, req.sessao!.usuarioId)))
      .returning({ id: favoritos.id });
    if (apagados.length === 0) throw naoEncontrado('Favorito não encontrado.');
    return reply.code(204).send();
  });

  // ---------- alertas
  app.get('/alerts', async (req) => {
    const lista = await db.select().from(alertas).where(eq(alertas.usuarioId, req.sessao!.usuarioId)).orderBy(desc(alertas.criadoEm));
    return lista.map(paraAlerta);
  });

  app.post('/alerts', async (req, reply) => {
    const dados = validar(alertaSchema, req.body);
    const usuarioId = req.sessao!.usuarioId;
    const [{ total } = { total: 0 }] = await db.select({ total: count() }).from(alertas).where(eq(alertas.usuarioId, usuarioId));
    if (total >= LIMITE_ALERTAS) throw invalido(`Limite de ${LIMITE_ALERTAS} alertas atingido.`);
    const [novo] = await db
      .insert(alertas)
      .values({ usuarioId, ...dados })
      .returning();
    return reply.code(201).send(paraAlerta(novo!));
  });

  app.patch('/alerts/:id', async (req) => {
    const { id } = validar(idSchema, req.params);
    const dados = validar(atualizarAlertaSchema, req.body);
    const usuarioId = req.sessao!.usuarioId;
    const [atual] = await db
      .select()
      .from(alertas)
      .where(and(eq(alertas.id, id), eq(alertas.usuarioId, usuarioId)));
    if (!atual) throw naoEncontrado('Alerta não encontrado.');
    // revalida o conjunto (ex.: preço precisa ser positivo)
    validar(alertaSchema, { ticker: atual.ticker, condicao: atual.condicao, valor: dados.valor ?? atual.valor });
    const [a] = await db
      .update(alertas)
      .set({ ...dados, ...(dados.ativo ? { ultimoDisparoEm: null } : {}) })
      .where(and(eq(alertas.id, id), eq(alertas.usuarioId, usuarioId)))
      .returning();
    return paraAlerta(a!);
  });

  app.delete('/alerts/:id', async (req, reply) => {
    const { id } = validar(idSchema, req.params);
    const apagados = await db
      .delete(alertas)
      .where(and(eq(alertas.id, id), eq(alertas.usuarioId, req.sessao!.usuarioId)))
      .returning({ id: alertas.id });
    if (apagados.length === 0) throw naoEncontrado('Alerta não encontrado.');
    return reply.code(204).send();
  });

  // ---------- notificações
  app.get('/notifications', async (req) => {
    const { page, apenasNaoLidas } = validar(
      z.object({ page: z.coerce.number().int().min(1).max(1000).default(1), apenasNaoLidas: z.enum(['true', 'false']).optional() }),
      req.query,
    );
    const usuarioId = req.sessao!.usuarioId;
    const filtro =
      apenasNaoLidas === 'true'
        ? and(eq(notificacoes.usuarioId, usuarioId), eq(notificacoes.lida, false))
        : eq(notificacoes.usuarioId, usuarioId);
    const [itens, [{ total } = { total: 0 }], [{ naoLidas } = { naoLidas: 0 }]] = await Promise.all([
      db
        .select()
        .from(notificacoes)
        .where(filtro)
        .orderBy(desc(notificacoes.criadaEm))
        .limit(30)
        .offset((page - 1) * 30),
      db.select({ total: count() }).from(notificacoes).where(filtro),
      db
        .select({ naoLidas: count() })
        .from(notificacoes)
        .where(and(eq(notificacoes.usuarioId, usuarioId), eq(notificacoes.lida, false))),
    ]);
    return {
      itens: itens.map((n): Notificacao => ({
        id: n.id,
        titulo: n.titulo,
        corpo: n.corpo,
        ticker: n.ticker,
        lida: n.lida,
        criadaEm: n.criadaEm.toISOString(),
      })),
      total,
      naoLidas,
    };
  });

  app.post('/notifications/read', async (req, reply) => {
    const { ids } = validar(z.object({ ids: z.array(z.uuid()).max(500).optional() }), req.body ?? {});
    const usuarioId = req.sessao!.usuarioId;
    const filtro = ids?.length
      ? and(eq(notificacoes.usuarioId, usuarioId), inArray(notificacoes.id, ids))
      : eq(notificacoes.usuarioId, usuarioId);
    await db.update(notificacoes).set({ lida: true }).where(filtro);
    return reply.code(204).send();
  });

  app.delete('/notifications', async (req, reply) => {
    await db.delete(notificacoes).where(eq(notificacoes.usuarioId, req.sessao!.usuarioId));
    return reply.code(204).send();
  });
}
