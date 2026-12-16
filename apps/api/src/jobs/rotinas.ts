// Rotinas diárias: resumo dos favoritos no fim do pregão e limpeza de dados antigos.
import { formatarPercentual, type Preferencias } from '@radar/shared';
import { and, eq, isNotNull, lt, or, sql } from 'drizzle-orm';
import type { Banco } from '../db/client.js';
import { auditoria, favoritos, notificacoes, refreshTokens, usuarios } from '../db/schema.js';
import type { ServicoMercado } from '../market/servico.js';
import type { ServicoNotificacoes } from '../notifications/servico.js';

const DIA = 86_400_000;

/** Hora e dia da semana em Brasília (a B3 fecha às 17h/18h; o resumo sai depois das 18h15). */
export function agoraEmBrasilia(data = new Date()): { hora: number; minuto: number; diaSemana: number; dia: string } {
  const partes = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Sao_Paulo',
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    })
      .formatToParts(data)
      .map((p) => [p.type, p.value]),
  );
  const dias = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    hora: Number(partes.hour) % 24,
    minuto: Number(partes.minute),
    diaSemana: dias.indexOf(partes.weekday!),
    dia: `${partes.year}-${partes.month}-${partes.day}`,
  };
}

export function montarResumo(cotacoes: { ticker: string; variacaoDia: number }[]): { titulo: string; corpo: string } | null {
  if (cotacoes.length === 0) return null;
  const ordenadas = [...cotacoes].sort((a, b) => b.variacaoDia - a.variacaoDia);
  const media = cotacoes.reduce((s, c) => s + c.variacaoDia, 0) / cotacoes.length;
  const subiram = cotacoes.filter((c) => c.variacaoDia > 0).length;
  const melhor = ordenadas[0]!;
  const pior = ordenadas.at(-1)!;
  const partes = [
    `${subiram} de ${cotacoes.length} subiram.`,
    `Destaque: ${melhor.ticker} ${formatarPercentual(melhor.variacaoDia, 2, true)}.`,
  ];
  if (pior.ticker !== melhor.ticker) partes.push(`Pior: ${pior.ticker} ${formatarPercentual(pior.variacaoDia, 2, true)}.`);
  return { titulo: `📊 Resumo do dia: favoritos ${formatarPercentual(media, 2, true)} em média`, corpo: partes.join(' ') };
}

export class Rotinas {
  private timer: NodeJS.Timeout | null = null;
  private ultimoResumo = '';
  private ultimaLimpeza = '';

  constructor(
    private readonly db: Banco,
    private readonly mercado: ServicoMercado,
    private readonly notificacoes: ServicoNotificacoes,
    private readonly log: { info: (o: unknown, m?: string) => void; warn: (o: unknown, m?: string) => void },
  ) {}

  iniciar(): void {
    this.timer = setInterval(() => void this.tique(), 5 * 60_000);
    this.timer.unref();
  }

  parar(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tique(agora = new Date()): Promise<void> {
    const br = agoraEmBrasilia(agora);
    if (br.dia !== this.ultimaLimpeza && br.hora >= 3) {
      this.ultimaLimpeza = br.dia;
      await this.limpar(agora).catch((e: Error) => this.log.warn({ err: e.message }, 'falha na limpeza'));
    }
    const diaUtil = br.diaSemana >= 1 && br.diaSemana <= 5;
    if (diaUtil && br.dia !== this.ultimoResumo && (br.hora > 18 || (br.hora === 18 && br.minuto >= 15))) {
      this.ultimoResumo = br.dia;
      await this.enviarResumos().catch((e: Error) => this.log.warn({ err: e.message }, 'falha no resumo diário'));
    }
  }

  /** Envia o resumo para quem ligou "resumoDiario". Devolve quantos foram enviados. */
  async enviarResumos(): Promise<number> {
    const interessados = await this.db
      .select({ id: usuarios.id, preferencias: usuarios.preferencias })
      .from(usuarios)
      .where(and(eq(usuarios.desativado, false), sql`${usuarios.preferencias}->>'resumoDiario' = 'true'`));
    if (interessados.length === 0) return 0;
    const favs = await this.db.select({ usuarioId: favoritos.usuarioId, ticker: favoritos.ticker }).from(favoritos);
    const porUsuario = new Map<string, string[]>();
    for (const f of favs) porUsuario.set(f.usuarioId, [...(porUsuario.get(f.usuarioId) ?? []), f.ticker]);
    const tickers = [...new Set(interessados.flatMap((u) => porUsuario.get(u.id) ?? []))];
    if (tickers.length === 0) return 0;
    const cotacoes = new Map((await this.mercado.cotacoes(tickers)).map((c) => [c.ticker, c]));
    let enviados = 0;
    for (const u of interessados) {
      if (!(u.preferencias as Preferencias).resumoDiario) continue;
      const doUsuario = (porUsuario.get(u.id) ?? []).map((t) => cotacoes.get(t)).filter((c) => c !== undefined);
      const resumo = montarResumo(doUsuario);
      if (!resumo) continue;
      await this.notificacoes.notificar(u.id, resumo);
      enviados++;
    }
    this.log.info({ enviados }, 'resumos diários enviados');
    return enviados;
  }

  /** Retenção: notificações lidas > 90 dias, não lidas > 180, sessões vencidas/revogadas > 7 dias, auditoria > 1 ano. */
  async limpar(agora = new Date()): Promise<{ notificacoes: number; sessoes: number; auditoria: number }> {
    const antes = (dias: number) => new Date(agora.getTime() - dias * DIA);
    const n = await this.db
      .delete(notificacoes)
      .where(or(and(eq(notificacoes.lida, true), lt(notificacoes.criadaEm, antes(90))), lt(notificacoes.criadaEm, antes(180))))
      .returning({ id: notificacoes.id });
    const s = await this.db
      .delete(refreshTokens)
      .where(or(lt(refreshTokens.expiraEm, antes(7)), and(isNotNull(refreshTokens.revogadoEm), lt(refreshTokens.revogadoEm, antes(7)))))
      .returning({ id: refreshTokens.id });
    const a = await this.db
      .delete(auditoria)
      .where(lt(auditoria.criadoEm, antes(365)))
      .returning({ id: auditoria.id });
    const total = { notificacoes: n.length, sessoes: s.length, auditoria: a.length };
    this.log.info(total, 'limpeza de dados antigos');
    return total;
  }
}
