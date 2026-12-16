// Conta de teste para desenvolvimento (DEMO_USER=true). Nunca roda em produção (o config recusa).
import { eq } from 'drizzle-orm';
import type { Cifra } from '../lib/cifra.js';
import { gerarHashSenha } from '../lib/senha.js';
import type { Banco } from './client.js';
import { alertas, favoritos, notificacoes, posicoes, usuarios } from './schema.js';

export const CONTA_DEMO = { nome: 'Usuário Teste', email: 'teste@radar.dev', senha: 'RadarTeste2026' } as const;

/** Cria a conta de teste com dados de exemplo, se ainda não existir. Devolve true se criou. */
export async function criarContaDemo(db: Banco, cifra: Cifra): Promise<boolean> {
  const [existe] = await db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, CONTA_DEMO.email));
  if (existe) return false;
  const [u] = await db
    .insert(usuarios)
    .values({
      nome: CONTA_DEMO.nome,
      email: CONTA_DEMO.email,
      senhaHash: await gerarHashSenha(CONTA_DEMO.senha),
      papel: 'admin',
      preferencias: { resumoDiario: true },
    })
    .returning({ id: usuarios.id });
  const usuarioId = u!.id;
  await db.insert(favoritos).values([
    { usuarioId, ticker: 'PETR4', tipo: 'acao', notaCifrada: cifra.cifrar('Acompanhar dividendos e preço do petróleo') },
    { usuarioId, ticker: 'ITUB4', tipo: 'acao' },
    { usuarioId, ticker: 'WEGE3', tipo: 'acao' },
    { usuarioId, ticker: 'HGLG11', tipo: 'fii' },
    { usuarioId, ticker: 'MXRF11', tipo: 'fii' },
  ]);
  await db.insert(posicoes).values([
    { usuarioId, ticker: 'PETR4', tipo: 'acao', quantidade: 100, precoMedio: 32.5 },
    { usuarioId, ticker: 'ITUB4', tipo: 'acao', quantidade: 80, precoMedio: 34.2, dividendYield: 0.07 },
    { usuarioId, ticker: 'MXRF11', tipo: 'fii', quantidade: 600, precoMedio: 10.1, dividendYield: 0.12 },
    { usuarioId, ticker: 'HGLG11', tipo: 'fii', quantidade: 12, precoMedio: 155, dividendYield: 0.085 },
  ]);
  await db.insert(alertas).values([
    { usuarioId, ticker: 'PETR4', condicao: 'preco_abaixo', valor: 30, repetir: true },
    { usuarioId, ticker: 'WEGE3', condicao: 'variacao_dia_abaixo', valor: -3 },
    // dispara logo no primeiro ciclo, para ver a notificação chegando
    { usuarioId, ticker: 'VALE3', condicao: 'preco_acima', valor: 1 },
  ]);
  await db.insert(notificacoes).values({
    usuarioId,
    titulo: '👋 Bem-vindo à conta de teste',
    corpo: 'Ela já tem favoritos, carteira e alertas de exemplo. Um alerta de VALE3 vai disparar em instantes.',
  });
  return true;
}
