import { count, desc, eq, gte } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Contexto } from '../contexto.js';
import { alertas, auditoria, favoritos, usuarios } from '../db/schema.js';
import { invalido, naoEncontrado, proibido } from '../lib/erros.js';
import { validar } from '../lib/validar.js';

export async function rotasAdmin(app: FastifyInstance, ctx: Contexto): Promise<void> {
  const { db } = ctx;
  app.addHook('preHandler', app.autenticar);
  app.addHook('preHandler', async (req) => {
    if (req.sessao?.papel !== 'admin') throw proibido();
  });

  app.get('/admin/stats', async () => {
    const umDia = new Date(Date.now() - 86400000);
    const [[u], [f], [a], [l]] = await Promise.all([
      db.select({ n: count() }).from(usuarios),
      db.select({ n: count() }).from(favoritos),
      db.select({ n: count() }).from(alertas).where(eq(alertas.ativo, true)),
      db.select({ n: count() }).from(auditoria).where(gte(auditoria.criadoEm, umDia)),
    ]);
    return {
      usuarios: u?.n ?? 0,
      favoritos: f?.n ?? 0,
      alertasAtivos: a?.n ?? 0,
      eventos24h: l?.n ?? 0,
      conexoesTempoReal: ctx.hub.totalConexoes,
    };
  });

  app.get('/admin/users', async (req) => {
    const { page } = validar(z.object({ page: z.coerce.number().int().min(1).default(1) }), req.query);
    return db
      .select({
        id: usuarios.id,
        nome: usuarios.nome,
        email: usuarios.email,
        papel: usuarios.papel,
        desativado: usuarios.desativado,
        criadoEm: usuarios.criadoEm,
      })
      .from(usuarios)
      .orderBy(desc(usuarios.criadoEm))
      .limit(50)
      .offset((page - 1) * 50);
  });

  app.patch('/admin/users/:id', async (req) => {
    const { id } = validar(z.object({ id: z.uuid() }), req.params);
    const dados = validar(z.object({ desativado: z.boolean().optional(), papel: z.enum(['admin', 'usuario']).optional() }), req.body);
    if (id === req.sessao!.usuarioId) throw invalido('Você não pode alterar a própria conta por aqui.');
    const [u] = await db
      .update(usuarios)
      .set({ ...dados, atualizadoEm: new Date() })
      .where(eq(usuarios.id, id))
      .returning({ id: usuarios.id });
    if (!u) throw naoEncontrado('Usuário não encontrado.');
    if (dados.desativado || dados.papel) {
      await ctx.tokens.revogarTodos(id);
      ctx.hub.desconectar(id);
    }
    await ctx.auditoria.registrar('admin_altera_usuario', req.sessao!.usuarioId, req.ip, { alvo: id, ...dados });
    return { ok: true };
  });

  app.get('/admin/audit', async () =>
    db
      .select({ acao: auditoria.acao, usuarioId: auditoria.usuarioId, criadoEm: auditoria.criadoEm })
      .from(auditoria)
      .orderBy(desc(auditoria.criadoEm))
      .limit(200),
  );

  app.post('/admin/cache/clear', async () => {
    ctx.mercado.limparCache();
    return { ok: true };
  });
}
