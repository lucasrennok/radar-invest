// Conexões em tempo real (WebSocket) de cada usuário: o desktop recebe as notificações na hora.
import { randomBytes } from 'node:crypto';

export interface ConexaoTempoReal {
  send(dados: string): void;
  close(codigo?: number, motivo?: string): void;
  readyState: number;
}

export class HubTempoReal {
  private readonly conexoes = new Map<string, Set<ConexaoTempoReal>>();
  private readonly tickets = new Map<string, { usuarioId: string; expira: number }>();

  /** Ticket de uso único (30 s) para abrir o WebSocket sem pôr o token de acesso na URL. */
  criarTicket(usuarioId: string): string {
    const ticket = randomBytes(24).toString('base64url');
    this.tickets.set(ticket, { usuarioId, expira: Date.now() + 30_000 });
    return ticket;
  }

  usarTicket(ticket: string): string | null {
    const dados = this.tickets.get(ticket);
    this.tickets.delete(ticket);
    for (const [t, d] of this.tickets) if (d.expira < Date.now()) this.tickets.delete(t);
    return dados && dados.expira > Date.now() ? dados.usuarioId : null;
  }

  entrar(usuarioId: string, conexao: ConexaoTempoReal): () => void {
    const set = this.conexoes.get(usuarioId) ?? new Set();
    if (set.size >= 10) set.values().next().value?.close(4000, 'Muitas conexões');
    set.add(conexao);
    this.conexoes.set(usuarioId, set);
    return () => {
      set.delete(conexao);
      if (set.size === 0) this.conexoes.delete(usuarioId);
    };
  }

  enviar(usuarioId: string, evento: { tipo: string; dados: unknown }): number {
    const set = this.conexoes.get(usuarioId);
    if (!set) return 0;
    const mensagem = JSON.stringify(evento);
    let enviados = 0;
    for (const c of set) {
      if (c.readyState === 1) {
        c.send(mensagem);
        enviados++;
      }
    }
    return enviados;
  }

  /** Desconecta todas as sessões de um usuário (ex.: ao excluir a conta ou sair de todos os aparelhos). */
  desconectar(usuarioId: string): void {
    for (const c of this.conexoes.get(usuarioId) ?? []) c.close(4001, 'Sessão encerrada');
    this.conexoes.delete(usuarioId);
  }

  get totalConexoes(): number {
    let n = 0;
    for (const s of this.conexoes.values()) n += s.size;
    return n;
  }
}
