import { and, eq, inArray } from 'drizzle-orm';
import type { Preferencias } from '@radar/shared';
import type { Banco } from '../db/client.js';
import { dispositivos, notificacoes, usuarios } from '../db/schema.js';
import type { Cifra } from '../lib/cifra.js';
import type { HubTempoReal } from './hub.js';
import type { EnviadorPush } from './push.js';

export interface NovaNotificacao {
  titulo: string;
  corpo: string;
  ticker?: string | null;
}

/** Cria a notificação e entrega em todos os aparelhos da conta: desktop (tempo real) e celular (push). */
export class ServicoNotificacoes {
  constructor(
    private readonly db: Banco,
    private readonly hub: HubTempoReal,
    private readonly push: EnviadorPush,
    private readonly cifra: Cifra,
    private readonly log: { warn: (obj: unknown, msg?: string) => void },
  ) {}

  async notificar(usuarioId: string, n: NovaNotificacao): Promise<void> {
    const [criada] = await this.db
      .insert(notificacoes)
      .values({ usuarioId, titulo: n.titulo.slice(0, 120), corpo: n.corpo.slice(0, 500), ticker: n.ticker ?? null })
      .returning();
    if (!criada) return;
    const [usuario] = await this.db.select({ preferencias: usuarios.preferencias }).from(usuarios).where(eq(usuarios.id, usuarioId));
    const prefs = (usuario?.preferencias ?? {}) as Preferencias;

    if (prefs.notificarDesktop !== false) {
      this.hub.enviar(usuarioId, {
        tipo: 'notificacao',
        dados: {
          id: criada.id,
          titulo: criada.titulo,
          corpo: criada.corpo,
          ticker: criada.ticker,
          lida: false,
          criadaEm: criada.criadaEm.toISOString(),
        },
      });
    }
    if (prefs.notificarPush === false) return;

    const aparelhos = await this.db
      .select({ id: dispositivos.id, token: dispositivos.pushTokenCifrado })
      .from(dispositivos)
      .where(and(eq(dispositivos.usuarioId, usuarioId), inArray(dispositivos.plataforma, ['android', 'ios'])));
    const mensagens = aparelhos
      .filter((a) => a.token)
      .map((a) => ({
        to: this.cifra.decifrar(a.token!),
        title: criada.titulo,
        body: criada.corpo,
        data: { ticker: criada.ticker, id: criada.id },
      }));
    if (mensagens.length === 0) return;
    try {
      const invalidos = await this.push.enviar(mensagens);
      if (invalidos.length) {
        const hashes = invalidos.map((t) => this.cifra.hashBusca(t));
        await this.db.delete(dispositivos).where(inArray(dispositivos.pushTokenHash, hashes));
      }
    } catch (erro) {
      this.log.warn({ err: (erro as Error).message }, 'falha ao enviar push');
    }
  }
}
