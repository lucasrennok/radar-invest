import { createHmac } from 'node:crypto';
import type { Banco } from '../db/client.js';
import { auditoria } from '../db/schema.js';

/** Registra ações sensíveis (login, troca de senha, exclusão). O IP vira hash, não fica guardado. */
export class Auditoria {
  constructor(
    private readonly db: Banco,
    private readonly sal: string,
  ) {}

  async registrar(acao: string, usuarioId: string | null, ip?: string, detalhes?: Record<string, unknown>): Promise<void> {
    const ipHash = ip ? createHmac('sha256', this.sal).update(ip).digest('base64url').slice(0, 16) : null;
    await this.db
      .insert(auditoria)
      .values({ acao, usuarioId, ipHash, detalhes: detalhes ?? null })
      .catch(() => undefined);
  }
}
