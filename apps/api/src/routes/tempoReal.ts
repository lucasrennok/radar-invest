import type { FastifyInstance } from 'fastify';
import type { Contexto } from '../contexto.js';

export async function rotasTempoReal(app: FastifyInstance, ctx: Contexto): Promise<void> {
  /** Passo 1: com o token de acesso, pede um ticket de uso único. */
  app.post('/ws/ticket', { preHandler: app.autenticar }, async (req) => ({ ticket: await ctx.hub.criarTicket(req.sessao!.usuarioId) }));

  /** Passo 2: abre o WebSocket com ?ticket=... */
  app.get('/ws', { websocket: true }, async (socket, req) => {
    // Os ouvintes entram antes de qualquer await, para não perder mensagens nem o fechamento.
    let sair = () => {};
    let fechou = false;
    const batimento = setInterval(() => socket.readyState === 1 && socket.ping(), 30_000);
    socket.on('message', (msg: Buffer) => {
      if (msg.toString() === 'ping') socket.send(JSON.stringify({ tipo: 'pong', dados: null }));
    });
    socket.on('close', () => {
      fechou = true;
      clearInterval(batimento);
      sair();
    });

    const ticket = (req.query as { ticket?: string }).ticket ?? '';
    const usuarioId = await ctx.hub.usarTicket(ticket).catch(() => null);
    if (fechou) return;
    if (!usuarioId) {
      socket.close(4401, 'Ticket inválido');
      return;
    }
    sair = ctx.hub.entrar(usuarioId, socket);
    socket.send(JSON.stringify({ tipo: 'conectado', dados: { em: new Date().toISOString() } }));
  });
}
