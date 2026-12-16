import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { notificacoes, refreshTokens } from '../src/db/schema.js';
import { agoraEmBrasilia, montarResumo } from '../src/jobs/rotinas.js';
import { montar } from './ajuda.js';

let t: Awaited<ReturnType<typeof montar>>;
beforeAll(async () => {
  t = await montar();
});
afterAll(() => t.fechar());

describe('rotinas diárias', () => {
  it('converte o horário para Brasília', () => {
    const br = agoraEmBrasilia(new Date('2026-12-16T21:30:00Z')); // quarta, 18:30 em Brasília
    expect(br).toMatchObject({ hora: 18, minuto: 30, diaSemana: 3, dia: '2026-12-16' });
  });

  it('monta o texto do resumo', () => {
    const r = montarResumo([
      { ticker: 'PETR4', variacaoDia: 2 },
      { ticker: 'VALE3', variacaoDia: -1 },
    ]);
    expect(r!.corpo).toContain('1 de 2 subiram');
    expect(r!.corpo).toContain('PETR4');
    expect(montarResumo([])).toBeNull();
  });

  it('manda o resumo só para quem ligou a preferência, uma vez por dia útil', async () => {
    const quer = await t.novoUsuario();
    const naoQuer = await t.novoUsuario();
    for (const u of [quer, naoQuer])
      await t.app.inject({ method: 'POST', url: '/favorites', headers: u.auth, payload: { ticker: 'PETR4' } });
    await t.app.inject({ method: 'PATCH', url: '/me/preferences', headers: quer.auth, payload: { resumoDiario: true } });

    const quarta1830 = new Date('2026-12-16T21:30:00Z');
    await t.rotinas.tique(quarta1830);
    await t.rotinas.tique(new Date(quarta1830.getTime() + 600_000)); // não repete no mesmo dia
    const lista = async (u: typeof quer) => (await t.app.inject({ method: 'GET', url: '/notifications', headers: u.auth })).json();
    expect((await lista(quer)).itens.filter((n: { titulo: string }) => n.titulo.includes('Resumo'))).toHaveLength(1);
    expect((await lista(naoQuer)).total).toBe(0);

    // sábado não manda
    await t.rotinas.tique(new Date('2026-12-19T21:30:00Z'));
    expect((await lista(quer)).itens.filter((n: { titulo: string }) => n.titulo.includes('Resumo'))).toHaveLength(1);
  });

  it('apaga notificações lidas antigas e sessões vencidas, sem mexer no que é recente', async () => {
    const u = await t.novoUsuario();
    const velha = new Date(Date.now() - 100 * 86_400_000);
    await t.ctx.db.insert(notificacoes).values([
      { usuarioId: u.id, titulo: 'velha lida', corpo: '', lida: true, criadaEm: velha },
      { usuarioId: u.id, titulo: 'velha não lida', corpo: '', lida: false, criadaEm: velha },
      { usuarioId: u.id, titulo: 'nova', corpo: '', lida: true },
    ]);
    await t.ctx.db.update(refreshTokens).set({ expiraEm: velha }).where(eq(refreshTokens.usuarioId, u.id));
    const r = await t.rotinas.limpar();
    expect(r.notificacoes).toBeGreaterThanOrEqual(1);
    expect(r.sessoes).toBeGreaterThanOrEqual(1);
    const restantes = (await t.ctx.db.select().from(notificacoes).where(eq(notificacoes.usuarioId, u.id))).map((n) => n.titulo).sort();
    expect(restantes).toEqual(['nova', 'velha não lida']);
  });
});
