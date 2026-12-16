import type { Config } from './config.js';
import type { Banco } from './db/client.js';
import type { Auditoria } from './lib/auditoria.js';
import type { Cifra } from './lib/cifra.js';
import type { ServicoTokens } from './lib/tokens.js';
import type { ServicoMercado } from './market/servico.js';
import type { ServicoNoticias } from './news/noticias.js';
import type { HubTempoReal } from './notifications/hub.js';
import type { ServicoNotificacoes } from './notifications/servico.js';

export interface Contexto {
  config: Config;
  db: Banco;
  ping: () => Promise<void>;
  cifra: Cifra;
  tokens: ServicoTokens;
  auditoria: Auditoria;
  mercado: ServicoMercado;
  noticias: ServicoNoticias;
  hub: HubTempoReal;
  notificacoes: ServicoNotificacoes;
}
