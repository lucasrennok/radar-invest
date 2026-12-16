import { preferenciasSchema, senhaSchema } from '@radar/shared';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Contexto } from '../contexto.js';
import { alertas, dispositivos, favoritos, notificacoes, posicoes, refreshTokens, usuarios } from '../db/schema.js';
import { naoAutorizado, naoEncontrado } from '../lib/erros.js';
import { conferirSenha, gerarHashSenha } from '../lib/senha.js';
import { validar } from '../lib/validar.js';
import { usuarioPublico } from './util.js';

export async function rotasMe(app: FastifyInstance, ctx: Contexto): Promise<void> {
  const { db, cifra, tokens, auditoria } = ctx;
  app.addHook('preHandler', app.autenticar);

  async function usuarioAtual(id: string) {
    const [u] = await db.select().from(usuarios).where(eq(usuarios.id, id));
    if (!u || u.desativado) throw naoEncontrado('Conta não encontrada.');
    return u;
  }

  app.get('/me', async (req) => usuarioPublico(await usuarioAtual(req.sessao!.usuarioId)));

  app.patch('/me/preferences', async (req) => {
    const prefs = validar(preferenciasSchema, req.body);
    const atual = await usuarioAtual(req.sessao!.usuarioId);
    const [u] = await db
      .update(usuarios)
      .set({ preferencias: { ...(atual.preferencias as object), ...prefs }, atualizadoEm: new Date() })
      .where(eq(usuarios.id, atual.id))
      .returning();
    return usuarioPublico(u!);
  });

  app.post('/me/password', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { senhaAtual, novaSenha } = validar(z.object({ senhaAtual: z.string().min(1).max(200), novaSenha: senhaSchema }), req.body);
    const u = await usuarioAtual(req.sessao!.usuarioId);
    if (!(await conferirSenha(u.senhaHash, senhaAtual))) throw naoAutorizado('Senha atual incorreta.');
    await db
      .update(usuarios)
      .set({ senhaHash: await gerarHashSenha(novaSenha), atualizadoEm: new Date() })
      .where(eq(usuarios.id, u.id));
    await tokens.revogarTodos(u.id); // derruba as outras sessões
    await auditoria.registrar('troca_senha', u.id, req.ip);
    return reply.code(204).send();
  });

  app.get('/me/sessions', async (req) => {
    const sessoes = await db
      .select({
        id: refreshTokens.id,
        dispositivo: refreshTokens.dispositivo,
        criadoEm: refreshTokens.criadoEm,
        expiraEm: refreshTokens.expiraEm,
      })
      .from(refreshTokens)
      .where(and(eq(refreshTokens.usuarioId, req.sessao!.usuarioId), isNull(refreshTokens.revogadoEm)))
      .orderBy(desc(refreshTokens.criadoEm));
    return sessoes.filter((s) => s.expiraEm.getTime() > Date.now());
  });

  /** Portabilidade (LGPD): todos os dados da conta num JSON. */
  app.get('/me/export', async (req, reply) => {
    const id = req.sessao!.usuarioId;
    const u = await usuarioAtual(id);
    const [favs, alts, notifs, carteira] = await Promise.all([
      db.select().from(favoritos).where(eq(favoritos.usuarioId, id)),
      db.select().from(alertas).where(eq(alertas.usuarioId, id)),
      db.select().from(notificacoes).where(eq(notificacoes.usuarioId, id)),
      db.select().from(posicoes).where(eq(posicoes.usuarioId, id)),
    ]);
    await auditoria.registrar('exportacao', id, req.ip);
    reply.header('Content-Disposition', 'attachment; filename="radar-invest-dados.json"');
    return {
      exportadoEm: new Date().toISOString(),
      conta: usuarioPublico(u),
      favoritos: favs.map((f) => ({
        ticker: f.ticker,
        tipo: f.tipo,
        nota: f.notaCifrada ? cifra.decifrar(f.notaCifrada) : null,
        criadoEm: f.criadoEm,
      })),
      alertas: alts.map(({ usuarioId: _u, ...a }) => a),
      notificacoes: notifs.map(({ usuarioId: _u, ...n }) => n),
      carteira: carteira.map(({ usuarioId: _u, ...p }) => p),
    };
  });

  /** "Zerar" a conta: apaga favoritos, carteira, alertas, notificações e preferências, mas mantém o login. */
  app.delete('/me/data', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { senha } = validar(z.object({ senha: z.string().min(1).max(200) }), req.body);
    const u = await usuarioAtual(req.sessao!.usuarioId);
    if (!(await conferirSenha(u.senhaHash, senha))) throw naoAutorizado('Senha incorreta.');
    await db.transaction(async (tx) => {
      await tx.delete(favoritos).where(eq(favoritos.usuarioId, u.id));
      await tx.delete(posicoes).where(eq(posicoes.usuarioId, u.id));
      await tx.delete(alertas).where(eq(alertas.usuarioId, u.id));
      await tx.delete(notificacoes).where(eq(notificacoes.usuarioId, u.id));
      await tx.update(usuarios).set({ preferencias: {}, atualizadoEm: new Date() }).where(eq(usuarios.id, u.id));
    });
    await auditoria.registrar('dados_apagados', u.id, req.ip);
    return reply.code(204).send();
  });

  /** Exclusão da conta e de todos os dados (LGPD). Pede a senha de novo. */
  app.delete('/me', { config: { rateLimit: { max: 5, timeWindow: '1 minute' } } }, async (req, reply) => {
    const { senha } = validar(z.object({ senha: z.string().min(1).max(200) }), req.body);
    const u = await usuarioAtual(req.sessao!.usuarioId);
    if (!(await conferirSenha(u.senhaHash, senha))) throw naoAutorizado('Senha incorreta.');
    await db.delete(usuarios).where(eq(usuarios.id, u.id)); // o resto sai em cascata
    ctx.hub.desconectar(u.id);
    await auditoria.registrar('conta_excluida', null, req.ip);
    return reply.code(204).send();
  });

  // Dispositivos (push do celular e identificação do desktop)
  app.post('/devices', async (req, reply) => {
    const dados = validar(
      z.object({
        plataforma: z.enum(['android', 'ios', 'desktop']),
        pushToken: z
          .string()
          .trim()
          .max(300)
          .regex(/^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]+\]$/)
          .optional(),
        nome: z.string().trim().max(80).optional(),
      }),
      req.body,
    );
    const usuarioId = req.sessao!.usuarioId;
    const hash = dados.pushToken ? cifra.hashBusca(dados.pushToken) : null;
    if (hash) await db.delete(dispositivos).where(eq(dispositivos.pushTokenHash, hash)); // token mudou de dono
    const [d] = await db
      .insert(dispositivos)
      .values({
        usuarioId,
        plataforma: dados.plataforma,
        nome: dados.nome ?? null,
        pushTokenCifrado: dados.pushToken ? cifra.cifrar(dados.pushToken) : null,
        pushTokenHash: hash,
      })
      .returning({ id: dispositivos.id });
    return reply.code(201).send(d);
  });

  app.delete('/devices/:id', async (req, reply) => {
    const { id } = validar(z.object({ id: z.uuid() }), req.params);
    await db.delete(dispositivos).where(and(eq(dispositivos.id, id), eq(dispositivos.usuarioId, req.sessao!.usuarioId)));
    return reply.code(204).send();
  });
}
