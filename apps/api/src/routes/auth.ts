import { cadastroSchema, loginSchema, VERSAO_DOCUMENTOS_LEGAIS } from '@radar/shared';
import { count, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { lista } from '../config.js';
import type { Contexto } from '../contexto.js';
import { usuarios } from '../db/schema.js';
import { conflito, ErroApi, naoAutorizado, proibido } from '../lib/erros.js';
import { conferirSenha, gerarHashSenha } from '../lib/senha.js';
import { validar } from '../lib/validar.js';
import { usuarioPublico } from './util.js';

const MAX_FALHAS = 5;
const BLOQUEIO_MS = 15 * 60_000;
const refreshSchema = z.object({ refreshToken: z.string().min(20).max(200) });

export async function rotasAuth(app: FastifyInstance, ctx: Contexto): Promise<void> {
  const { db, tokens, auditoria, config } = ctx;
  const limiteAuth = { config: { rateLimit: { max: config.AUTH_RATE_LIMIT, timeWindow: '1 minute' } } };

  app.post('/auth/register', limiteAuth, async (req, reply) => {
    if (!config.REGISTRATION_OPEN) throw proibido('Cadastro fechado. Peça acesso ao administrador.');
    const dados = validar(cadastroSchema, req.body);
    const [{ total } = { total: 0 }] = await db.select({ total: count() }).from(usuarios);
    const admin = total === 0 || lista(config.ADMIN_EMAILS.toLowerCase()).includes(dados.email);
    try {
      const [novo] = await db
        .insert(usuarios)
        .values({ nome: dados.nome, email: dados.email, senhaHash: await gerarHashSenha(dados.senha), papel: admin ? 'admin' : 'usuario' })
        .returning();
      await auditoria.registrar('cadastro', novo!.id, req.ip, dados.aceiteTermos ? { aceiteTermos: VERSAO_DOCUMENTOS_LEGAIS } : undefined);
      return reply.code(201).send(usuarioPublico(novo!));
    } catch (erro) {
      if (
        (erro as { code?: string; cause?: { code?: string } }).code === '23505' ||
        (erro as { cause?: { code?: string } }).cause?.code === '23505'
      ) {
        throw conflito('Já existe uma conta com este e-mail.');
      }
      throw erro;
    }
  });

  app.post('/auth/login', limiteAuth, async (req) => {
    const dados = validar(loginSchema, req.body);
    const [usuario] = await db.select().from(usuarios).where(eq(usuarios.email, dados.email)).limit(1);
    if (usuario?.bloqueadoAte && usuario.bloqueadoAte.getTime() > Date.now()) {
      throw new ErroApi(429, 'BLOQUEADO', 'Muitas tentativas. Tente de novo em alguns minutos.');
    }
    const ok = await conferirSenha(usuario?.senhaHash ?? null, dados.senha);
    if (!usuario || !ok || usuario.desativado) {
      if (usuario && !ok) {
        const falhas = usuario.falhasLogin + 1;
        await db
          .update(usuarios)
          .set({
            falhasLogin: falhas >= MAX_FALHAS ? 0 : falhas,
            bloqueadoAte: falhas >= MAX_FALHAS ? new Date(Date.now() + BLOQUEIO_MS) : null,
          })
          .where(eq(usuarios.id, usuario.id));
        await auditoria.registrar('login_falhou', usuario.id, req.ip, { bloqueado: falhas >= MAX_FALHAS });
      }
      throw naoAutorizado('E-mail ou senha incorretos.');
    }
    if (usuario.falhasLogin > 0 || usuario.bloqueadoAte) {
      await db.update(usuarios).set({ falhasLogin: 0, bloqueadoAte: null }).where(eq(usuarios.id, usuario.id));
    }
    await auditoria.registrar('login', usuario.id, req.ip, { dispositivo: dados.dispositivo ?? null });
    return tokens.emitir({ usuarioId: usuario.id, papel: usuario.papel }, dados.dispositivo);
  });

  app.post('/auth/refresh', limiteAuth, async (req) => {
    const { refreshToken } = validar(refreshSchema, req.body);
    return tokens.renovar(refreshToken, async (id) => {
      const [u] = await db.select({ papel: usuarios.papel, desativado: usuarios.desativado }).from(usuarios).where(eq(usuarios.id, id));
      return u && !u.desativado ? u.papel : null;
    });
  });

  app.post('/auth/logout', { preHandler: app.autenticar }, async (req, reply) => {
    const { refreshToken } = validar(refreshSchema, req.body);
    await tokens.revogar(refreshToken, req.sessao!.usuarioId);
    return reply.code(204).send();
  });

  app.post('/auth/logout-all', { preHandler: app.autenticar }, async (req, reply) => {
    await tokens.revogarTodos(req.sessao!.usuarioId);
    ctx.hub.desconectar(req.sessao!.usuarioId);
    await auditoria.registrar('sair_de_todos', req.sessao!.usuarioId, req.ip);
    return reply.code(204).send();
  });
}
