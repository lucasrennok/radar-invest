// Tokens de acesso (JWT curto) e de renovação (opaco, guardado só como hash e com rotação).
import { and, eq, isNull } from 'drizzle-orm';
import { jwtVerify, SignJWT } from 'jose';
import { randomBytes, randomUUID } from 'node:crypto';
import type { Tokens } from '@radar/shared';
import type { Banco } from '../db/client.js';
import { refreshTokens } from '../db/schema.js';
import { sha256 } from './cifra.js';
import { naoAutorizado } from './erros.js';

export interface Sessao {
  usuarioId: string;
  papel: 'admin' | 'usuario';
}

export class ServicoTokens {
  private readonly segredo: Uint8Array;

  constructor(
    private readonly db: Banco,
    segredo: string,
    private readonly minutosAcesso: number,
    private readonly diasRenovacao: number,
  ) {
    this.segredo = new TextEncoder().encode(segredo);
  }

  async criarAcesso(sessao: Sessao): Promise<{ token: string; expiraEm: number }> {
    const expiraEm = Math.floor(Date.now() / 1000) + this.minutosAcesso * 60;
    const token = await new SignJWT({ papel: sessao.papel })
      .setProtectedHeader({ alg: 'HS256' })
      .setSubject(sessao.usuarioId)
      .setIssuedAt()
      .setExpirationTime(expiraEm)
      .setIssuer('radar-invest')
      .setAudience('radar-invest-app')
      .setJti(randomUUID())
      .sign(this.segredo);
    return { token, expiraEm };
  }

  async verificarAcesso(token: string): Promise<Sessao> {
    try {
      const { payload } = await jwtVerify(token, this.segredo, {
        algorithms: ['HS256'],
        issuer: 'radar-invest',
        audience: 'radar-invest-app',
      });
      if (!payload.sub || (payload.papel !== 'admin' && payload.papel !== 'usuario')) throw new Error('payload');
      return { usuarioId: payload.sub, papel: payload.papel };
    } catch {
      throw naoAutorizado('Sessão expirada. Faça login de novo.');
    }
  }

  /** Cria um par novo (login). Cada login abre uma "família" de tokens de renovação. */
  async emitir(sessao: Sessao, dispositivo?: string, familia: string = randomUUID()): Promise<Tokens> {
    const refreshToken = randomBytes(32).toString('base64url');
    await this.db.insert(refreshTokens).values({
      usuarioId: sessao.usuarioId,
      tokenHash: sha256(refreshToken),
      familia,
      dispositivo: dispositivo ?? null,
      expiraEm: new Date(Date.now() + this.diasRenovacao * 86400000),
    });
    const { token, expiraEm } = await this.criarAcesso(sessao);
    return { accessToken: token, refreshToken, expiraEm };
  }

  /**
   * Troca um token de renovação por um par novo (rotação). Se um token já usado aparecer de novo,
   * é sinal de roubo: a família inteira é revogada e todos daquele login precisam entrar de novo.
   */
  async renovar(refreshToken: string, buscarPapel: (usuarioId: string) => Promise<Sessao['papel'] | null>): Promise<Tokens> {
    const [registro] = await this.db
      .select()
      .from(refreshTokens)
      .where(eq(refreshTokens.tokenHash, sha256(refreshToken)))
      .limit(1);
    if (!registro) throw naoAutorizado('Sessão inválida. Faça login de novo.');
    if (registro.revogadoEm) {
      await this.revogarFamilia(registro.familia);
      throw naoAutorizado('Sessão encerrada por segurança. Faça login de novo.');
    }
    if (registro.expiraEm.getTime() < Date.now()) throw naoAutorizado('Sessão expirada. Faça login de novo.');
    const papel = await buscarPapel(registro.usuarioId);
    if (!papel) {
      await this.revogarFamilia(registro.familia);
      throw naoAutorizado('Conta indisponível.');
    }
    // Revoga só se ainda não foi revogado (evita duas renovações simultâneas com o mesmo token)
    const revogados = await this.db
      .update(refreshTokens)
      .set({ revogadoEm: new Date() })
      .where(and(eq(refreshTokens.id, registro.id), isNull(refreshTokens.revogadoEm)))
      .returning({ id: refreshTokens.id });
    if (revogados.length === 0) {
      await this.revogarFamilia(registro.familia);
      throw naoAutorizado('Sessão encerrada por segurança. Faça login de novo.');
    }
    return this.emitir({ usuarioId: registro.usuarioId, papel }, registro.dispositivo ?? undefined, registro.familia);
  }

  async revogar(refreshToken: string, usuarioId: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revogadoEm: new Date() })
      .where(and(eq(refreshTokens.tokenHash, sha256(refreshToken)), eq(refreshTokens.usuarioId, usuarioId)));
  }

  async revogarFamilia(familia: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revogadoEm: new Date() })
      .where(and(eq(refreshTokens.familia, familia), isNull(refreshTokens.revogadoEm)));
  }

  async revogarTodos(usuarioId: string): Promise<void> {
    await this.db
      .update(refreshTokens)
      .set({ revogadoEm: new Date() })
      .where(and(eq(refreshTokens.usuarioId, usuarioId), isNull(refreshTokens.revogadoEm)));
  }
}
