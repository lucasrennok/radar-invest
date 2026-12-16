import WebSocket from 'ws';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { montar } from './ajuda.js';

let t: Awaited<ReturnType<typeof montar>>;
let base = '';
beforeAll(async () => {
  t = await montar();
  base = await t.app.listen({ port: 0, host: '127.0.0.1' });
});
afterAll(() => t.fechar());

function abrir(url: string): Promise<{ ws: WebSocket; mensagens: unknown[]; fechou: Promise<number> }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const mensagens: unknown[] = [];
    const fechou = new Promise<number>((r) => ws.on('close', (codigo) => r(codigo)));
    ws.on('message', (m) => mensagens.push(JSON.parse(m.toString())));
    ws.on('open', () => resolve({ ws, mensagens, fechou }));
    ws.on('error', reject);
  });
}

it('o desktop recebe a notificação pelo WebSocket assim que ela é criada', async () => {
  const u = await t.novoUsuario();
  const { ticket } = (await t.app.inject({ method: 'POST', url: '/ws/ticket', headers: u.auth })).json();
  const { ws, mensagens } = await abrir(`${base.replace('http', 'ws')}/ws?ticket=${ticket}`);
  await new Promise((r) => setTimeout(r, 100));
  await t.ctx.notificacoes.notificar(u.id, { titulo: 'PETR4 caiu', corpo: 'Agora R$ 29', ticker: 'PETR4' });
  await new Promise((r) => setTimeout(r, 100));
  expect(mensagens).toContainEqual(
    expect.objectContaining({ tipo: 'notificacao', dados: expect.objectContaining({ titulo: 'PETR4 caiu' }) }),
  );
  ws.close();
});

it('recusa conexão sem ticket válido', async () => {
  const { fechou } = await abrir(`${base.replace('http', 'ws')}/ws?ticket=falso`);
  expect(await fechou).toBe(4401);
});
