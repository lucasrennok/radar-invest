// Verifica os alertas de preço e dispara as notificações.
import { formatarPercentual, formatarReais, type CondicaoAlerta, type Cotacao } from '@radar/shared';
import { and, eq, inArray } from 'drizzle-orm';
import type { Banco } from '../db/client.js';
import { alertas } from '../db/schema.js';
import type { ServicoMercado } from '../market/servico.js';
import type { ServicoNotificacoes } from '../notifications/servico.js';

export function alertaDisparou(condicao: CondicaoAlerta, valor: number, c: Cotacao): boolean {
  switch (condicao) {
    case 'preco_acima':
      return c.preco >= valor;
    case 'preco_abaixo':
      return c.preco <= valor;
    case 'variacao_dia_acima':
      return c.variacaoDia >= valor;
    case 'variacao_dia_abaixo':
      return c.variacaoDia <= valor;
  }
}

export function mensagemDoAlerta(condicao: CondicaoAlerta, valor: number, c: Cotacao): { titulo: string; corpo: string } {
  const preco = formatarReais(c.preco);
  const variacao = formatarPercentual(c.variacaoDia, 2, true);
  switch (condicao) {
    case 'preco_acima':
      return { titulo: `📈 ${c.ticker} passou de ${formatarReais(valor)}`, corpo: `Agora em ${preco} (${variacao} hoje).` };
    case 'preco_abaixo':
      return { titulo: `📉 ${c.ticker} caiu abaixo de ${formatarReais(valor)}`, corpo: `Agora em ${preco} (${variacao} hoje).` };
    case 'variacao_dia_acima':
      return {
        titulo: `🚀 ${c.ticker} sobe ${variacao} hoje`,
        corpo: `Seu alerta era de ${formatarPercentual(valor, 2, true)}. Preço: ${preco}.`,
      };
    case 'variacao_dia_abaixo':
      return {
        titulo: `⚠️ ${c.ticker} cai ${variacao} hoje`,
        corpo: `Seu alerta era de ${formatarPercentual(valor, 2, true)}. Preço: ${preco}.`,
      };
  }
}

export class VerificadorAlertas {
  private timer: NodeJS.Timeout | null = null;
  private rodando = false;

  constructor(
    private readonly db: Banco,
    private readonly mercado: ServicoMercado,
    private readonly notificacoes: ServicoNotificacoes,
    private readonly cooldownMs: number,
    private readonly log: { info: (o: unknown, m?: string) => void; warn: (o: unknown, m?: string) => void },
  ) {}

  iniciar(intervaloMs: number): void {
    this.timer = setInterval(() => void this.verificar(), intervaloMs);
    this.timer.unref();
  }

  parar(): void {
    if (this.timer) clearInterval(this.timer);
  }

  /** Uma rodada: busca as cotações dos ativos com alerta e dispara os que bateram. Devolve quantos dispararam. */
  async verificar(agora = new Date()): Promise<number> {
    if (this.rodando) return 0;
    this.rodando = true;
    try {
      const ativos = await this.db.select().from(alertas).where(eq(alertas.ativo, true));
      if (ativos.length === 0) return 0;
      const tickers = [...new Set(ativos.map((a) => a.ticker))];
      const cotacoes = new Map((await this.mercado.cotacoes(tickers)).map((c) => [c.ticker, c]));
      let disparados = 0;
      const desativar: string[] = [];
      for (const alerta of ativos) {
        const cotacao = cotacoes.get(alerta.ticker);
        if (!cotacao) continue;
        if (alerta.ultimoDisparoEm && agora.getTime() - alerta.ultimoDisparoEm.getTime() < this.cooldownMs) continue;
        if (!alertaDisparou(alerta.condicao as CondicaoAlerta, alerta.valor, cotacao)) continue;
        await this.notificacoes.notificar(alerta.usuarioId, {
          ...mensagemDoAlerta(alerta.condicao as CondicaoAlerta, alerta.valor, cotacao),
          ticker: alerta.ticker,
        });
        await this.db.update(alertas).set({ ultimoDisparoEm: agora }).where(eq(alertas.id, alerta.id));
        if (!alerta.repetir) desativar.push(alerta.id);
        disparados++;
      }
      if (desativar.length)
        await this.db
          .update(alertas)
          .set({ ativo: false })
          .where(and(inArray(alertas.id, desativar)));
      if (disparados) this.log.info({ disparados }, 'alertas disparados');
      return disparados;
    } catch (erro) {
      this.log.warn({ err: (erro as Error).message }, 'falha ao verificar alertas');
      return 0;
    } finally {
      this.rodando = false;
    }
  }
}
