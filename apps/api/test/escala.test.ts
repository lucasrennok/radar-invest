// Modo várias instâncias: duas APIs, um banco e um Redis de verdade (redis-server).
// Sem o redis-server instalado, o teste é pulado (o modo padrão, sem Redis, é coberto pelos outros testes).
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import WebSocket from 'ws';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { carregarConfig } from '../src/config.js';
import { conectarEmMemoria, type ConexaoBanco } from '../src/db/client.js';
import { criarApp, type App } from '../src/app.js';
import { conectarRedis, EleicaoLider, type ConexaoRedis } from '../src/lib/redis.js';
import { FonteSimulada } from '../src/market/mock.js';
import { EnviadorMemoria } from '../src/notifications/push.js';

const temRedis = spawnSync('redis-server', ['--version']).status === 0;

function portaLivre(): Promise<number> {
  return new Promise((resolve) => {
    const s = createServer().listen(0, '127.0.0.1', () => {
      const porta = (s.address() as { port: number }).port;
      s.close(() => resolve(porta));
    });
  });
}

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe.skipIf(!temRedis)('várias instâncias com Redis', () => {
  let servidorRedis: ChildProcess;
  let url = '';
  let banco: ConexaoBanco;
  const conexoes: ConexaoRedis[] = [];
  const instancias: (App & { base: string })[] = [];

  beforeAll(async () => {
    const porta = await portaLivre();
    url = `redis://127.0.0.1:${porta}`;
    servidorRedis = spawn('redis-server', ['--port', String(porta), '--save', '', '--appendonly', 'no'], { stdio: 'ignore' });
    await espera(300);

    banco = await conectarEmMemoria();
    await banco.migrar();
    const config = carregarConfig({
      NODE_ENV: 'test',
      JWT_SECRET: randomBytes(32).toString('hex'),
      ENCRYPTION_KEY: randomBytes(32).toString('base64'),
      MARKET_PROVIDER: 'mock',
      JOBS_ENABLED: 'false',
      AUTH_RATE_LIMIT: '1000',
      RATE_LIMIT: '30',
      REDIS_URL: url,
    });
    const fonte = new FonteSimulada();
    for (let i = 0; i < 2; i++) {
      const redis = conectarRedis(url);
      conexoes.push(redis);
      const inst = await criarApp({ config, banco, redis, fonteMercado: fonte, fonteIndicadores: fonte, push: new EnviadorMemoria() });
      const base = await inst.app.listen({ port: 0, host: '127.0.0.1' });
      instancias.push({ ...inst, base });
    }
  });

  afterAll(async () => {
    for (const i of instancias) await i.app.close();
    for (const c of conexoes) await c.fechar();
    await banco?.fechar();
    servidorRedis?.kill();
  });

  async function usuario(app: App['app']) {
    const email = `escala-${randomBytes(4).toString('hex')}@exemplo.com`;
    const senha = 'senhaForte123';
    const r = await app.inject({ method: 'POST', url: '/auth/register', payload: { nome: 'Escala', email, senha } });
    const login = await app.inject({ method: 'POST', url: '/auth/login', payload: { email, senha, dispositivo: 'teste' } });
    return {
      id: (r.json() as { id: string }).id,
      auth: { authorization: `Bearer ${(login.json() as { accessToken: string }).accessToken}` },
    };
  }

  function abrir(url: string): Promise<{ ws: WebSocket; mensagens: { tipo: string; dados: unknown }[]; fechou: Promise<number> }> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const mensagens: { tipo: string; dados: unknown }[] = [];
      const fechou = new Promise<number>((r) => ws.on('close', (codigo) => r(codigo)));
      ws.on('message', (m) => mensagens.push(JSON.parse(m.toString())));
      ws.on('open', () => resolve({ ws, mensagens, fechou }));
      ws.on('error', reject);
    });
  }

  it('ticket criado numa instância abre o WebSocket na outra, e só uma vez', async () => {
    const [a, b] = instancias;
    const u = await usuario(a!.app);
    const { ticket } = (await a!.app.inject({ method: 'POST', url: '/ws/ticket', headers: u.auth })).json() as { ticket: string };
    const { ws, mensagens } = await abrir(`${b!.base.replace('http', 'ws')}/ws?ticket=${ticket}`);
    await espera(100);
    expect(mensagens[0]?.tipo).toBe('conectado');
    ws.close();
    const segunda = await abrir(`${a!.base.replace('http', 'ws')}/ws?ticket=${ticket}`);
    expect(await segunda.fechou).toBe(4401);
  });

  it('notificação gerada na instância A chega ao WebSocket conectado na B', async () => {
    const [a, b] = instancias;
    const u = await usuario(a!.app);
    const { ticket } = (await b!.app.inject({ method: 'POST', url: '/ws/ticket', headers: u.auth })).json() as { ticket: string };
    const { ws, mensagens } = await abrir(`${b!.base.replace('http', 'ws')}/ws?ticket=${ticket}`);
    await espera(100);
    await a!.ctx.notificacoes.notificar(u.id, { titulo: 'VALE3 subiu', corpo: 'Agora R$ 70', ticker: 'VALE3' });
    await espera(200);
    expect(mensagens.filter((m) => m.tipo === 'notificacao')).toHaveLength(1);
    ws.close();
  });

  it('"sair de todos os aparelhos" na A derruba o WebSocket que está na B', async () => {
    const [a, b] = instancias;
    const u = await usuario(a!.app);
    const { ticket } = (await b!.app.inject({ method: 'POST', url: '/ws/ticket', headers: u.auth })).json() as { ticket: string };
    const { fechou } = await abrir(`${b!.base.replace('http', 'ws')}/ws?ticket=${ticket}`);
    await espera(100);
    a!.ctx.hub.desconectar(u.id);
    expect(await fechou).toBe(4001);
  });

  it('o limite de requisições soma as duas instâncias', async () => {
    const [a, b] = instancias;
    let bloqueadas = 0;
    // limite 30/min por IP: 20 em cada instância passa do limite somado
    for (let i = 0; i < 20; i++) {
      for (const inst of [a!, b!]) {
        const r = await inst.app.inject({ method: 'GET', url: '/market/indicators', remoteAddress: '10.9.8.7' });
        if (r.statusCode === 429) bloqueadas++;
      }
    }
    expect(bloqueadas).toBe(10);
  });

  it('só uma instância vira líder dos jobs, e a outra assume quando ela sai', async () => {
    const r1 = conectarRedis(url);
    const r2 = conectarRedis(url);
    const estado = { l1: false, l2: false };
    const chave = `radar:lider:teste-${randomBytes(3).toString('hex')}`;
    const e1 = new EleicaoLider(r1.cmd, { assumir: () => (estado.l1 = true), perder: () => (estado.l1 = false) }, chave, 3000, 'inst-1');
    const e2 = new EleicaoLider(r2.cmd, { assumir: () => (estado.l2 = true), perder: () => (estado.l2 = false) }, chave, 3000, 'inst-2');
    await e1.iniciar();
    await e2.iniciar();
    expect(estado).toEqual({ l1: true, l2: false });
    await e1.tentar(); // renovação mantém
    await e2.tentar();
    expect(estado).toEqual({ l1: true, l2: false });
    await e1.parar(); // saída limpa libera na hora
    await e2.tentar();
    expect(estado).toEqual({ l1: false, l2: true });
    await e2.parar();
    await r1.fechar();
    await r2.fechar();
  });
});
