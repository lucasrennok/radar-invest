// Conexões em tempo real (WebSocket) de cada usuário: o desktop e a versão web recebem as notificações na hora.
// Com Redis (várias instâncias), os eventos passam por um canal pub/sub: a instância que gerou a notificação
// publica, e a que segura o WebSocket do usuário entrega. Sem Redis, tudo fica na memória desta instância.
import { randomBytes } from 'node:crypto';
import type { Redis } from 'ioredis';

export interface ConexaoTempoReal {
  send(dados: string): void;
  close(codigo?: number, motivo?: string): void;
  readyState: number;
}

type Evento = { tipo: string; dados: unknown };
type Mensagem = { origem: string; usuarioId: string } & ({ acao: 'enviar'; evento: Evento } | { acao: 'desconectar' });

const CANAL = 'radar:tempo-real';
const VALIDADE_TICKET_S = 30;

export class HubTempoReal {
  private readonly conexoes = new Map<string, Set<ConexaoTempoReal>>();
  private readonly tickets = new Map<string, { usuarioId: string; expira: number }>();
  /** Marca as mensagens deste hub no canal, para não entregar duas vezes o que já entregou localmente. */
  private readonly id = randomBytes(8).toString('hex');

  constructor(private readonly redis?: { cmd: Redis; sub: Redis }) {}

  /** Começa a ouvir o canal (só com Redis). */
  async iniciar(): Promise<void> {
    if (!this.redis) return;
    await this.redis.sub.subscribe(CANAL);
    this.redis.sub.on('message', (canal, texto) => {
      if (canal !== CANAL) return;
      try {
        const m = JSON.parse(texto) as Mensagem;
        if (m.origem === this.id) return; // esta instância já entregou localmente
        if (m.acao === 'enviar') this.enviarLocal(m.usuarioId, m.evento);
        else this.desconectarLocal(m.usuarioId);
      } catch {
        // mensagem malformada no canal: ignora
      }
    });
  }

  /** Ticket de uso único (30 s) para abrir o WebSocket sem pôr o token de acesso na URL. */
  async criarTicket(usuarioId: string): Promise<string> {
    const ticket = randomBytes(24).toString('base64url');
    // Com Redis o ticket vale em qualquer instância (o balanceador pode mandar o /ws para outra).
    if (this.redis) await this.redis.cmd.set(`radar:ticket:${ticket}`, usuarioId, 'EX', VALIDADE_TICKET_S);
    else this.tickets.set(ticket, { usuarioId, expira: Date.now() + VALIDADE_TICKET_S * 1000 });
    return ticket;
  }

  async usarTicket(ticket: string): Promise<string | null> {
    if (!/^[\w-]{20,64}$/.test(ticket)) return null;
    if (this.redis) return this.redis.cmd.getdel(`radar:ticket:${ticket}`);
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

  /** Entrega o evento ao usuário em qualquer instância. Devolve quantas conexões desta instância receberam. */
  enviar(usuarioId: string, evento: Evento): number {
    this.publicar({ origem: this.id, usuarioId, acao: 'enviar', evento });
    return this.enviarLocal(usuarioId, evento);
  }

  /** Desconecta todas as sessões de um usuário (ex.: ao excluir a conta ou sair de todos os aparelhos). */
  desconectar(usuarioId: string): void {
    this.publicar({ origem: this.id, usuarioId, acao: 'desconectar' });
    this.desconectarLocal(usuarioId);
  }

  get totalConexoes(): number {
    let n = 0;
    for (const s of this.conexoes.values()) n += s.size;
    return n;
  }

  private publicar(m: Mensagem) {
    if (this.redis) void this.redis.cmd.publish(CANAL, JSON.stringify(m)).catch(() => undefined);
  }

  private enviarLocal(usuarioId: string, evento: Evento): number {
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

  private desconectarLocal(usuarioId: string) {
    for (const c of this.conexoes.get(usuarioId) ?? []) c.close(4001, 'Sessão encerrada');
    this.conexoes.delete(usuarioId);
  }
}
