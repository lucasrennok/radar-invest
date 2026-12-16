import { sql } from 'drizzle-orm';
import { boolean, doublePrecision, index, integer, jsonb, pgTable, text, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

const criadoEm = () => timestamp('criado_em', { withTimezone: true }).notNull().defaultNow();

export const usuarios = pgTable('usuarios', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  nome: text('nome').notNull(),
  senhaHash: text('senha_hash').notNull(),
  papel: text('papel', { enum: ['admin', 'usuario'] })
    .notNull()
    .default('usuario'),
  preferencias: jsonb('preferencias')
    .notNull()
    .default(sql`'{}'::jsonb`),
  falhasLogin: integer('falhas_login').notNull().default(0),
  bloqueadoAte: timestamp('bloqueado_ate', { withTimezone: true }),
  desativado: boolean('desativado').notNull().default(false),
  criadoEm: criadoEm(),
  atualizadoEm: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
});

export const refreshTokens = pgTable(
  'refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull().unique(),
    familia: uuid('familia').notNull(),
    dispositivo: text('dispositivo'),
    expiraEm: timestamp('expira_em', { withTimezone: true }).notNull(),
    revogadoEm: timestamp('revogado_em', { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index('refresh_usuario_idx').on(t.usuarioId), index('refresh_familia_idx').on(t.familia)],
);

export const favoritos = pgTable(
  'favoritos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    ticker: text('ticker').notNull(),
    tipo: text('tipo').notNull().default('acao'),
    /** Nota pessoal do usuário, cifrada com AES-256-GCM. */
    notaCifrada: text('nota_cifrada'),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex('favorito_usuario_ticker_idx').on(t.usuarioId, t.ticker)],
);

export const posicoes = pgTable(
  'posicoes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    ticker: text('ticker').notNull(),
    tipo: text('tipo').notNull().default('acao'),
    quantidade: doublePrecision('quantidade').notNull(),
    precoMedio: doublePrecision('preco_medio').notNull(),
    dividendYield: doublePrecision('dividend_yield'),
    criadoEm: criadoEm(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex('posicao_usuario_ticker_idx').on(t.usuarioId, t.ticker)],
);

export const alertas = pgTable(
  'alertas',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    ticker: text('ticker').notNull(),
    condicao: text('condicao').notNull(),
    valor: doublePrecision('valor').notNull(),
    repetir: boolean('repetir').notNull().default(false),
    ativo: boolean('ativo').notNull().default(true),
    ultimoDisparoEm: timestamp('ultimo_disparo_em', { withTimezone: true }),
    criadoEm: criadoEm(),
  },
  (t) => [index('alerta_usuario_idx').on(t.usuarioId), index('alerta_ativo_idx').on(t.ativo)],
);

export const notificacoes = pgTable(
  'notificacoes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    titulo: text('titulo').notNull(),
    corpo: text('corpo').notNull(),
    ticker: text('ticker'),
    lida: boolean('lida').notNull().default(false),
    criadaEm: timestamp('criada_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('notificacao_usuario_data_idx').on(t.usuarioId, t.criadaEm)],
);

export const dispositivos = pgTable(
  'dispositivos',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id')
      .notNull()
      .references(() => usuarios.id, { onDelete: 'cascade' }),
    plataforma: text('plataforma').notNull(),
    nome: text('nome'),
    /** Token de push cifrado; o hash serve para achar duplicados sem decifrar. */
    pushTokenCifrado: text('push_token_cifrado'),
    pushTokenHash: text('push_token_hash'),
    ultimoUsoEm: timestamp('ultimo_uso_em', { withTimezone: true }).notNull().defaultNow(),
    criadoEm: criadoEm(),
  },
  (t) => [uniqueIndex('dispositivo_push_hash_idx').on(t.pushTokenHash), index('dispositivo_usuario_idx').on(t.usuarioId)],
);

export const auditoria = pgTable(
  'auditoria',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    usuarioId: uuid('usuario_id'),
    acao: text('acao').notNull(),
    /** IP anonimizado (hash com sal), para investigar abuso sem guardar o IP. */
    ipHash: text('ip_hash'),
    detalhes: jsonb('detalhes'),
    criadoEm: criadoEm(),
  },
  (t) => [index('auditoria_usuario_idx').on(t.usuarioId), index('auditoria_data_idx').on(t.criadoEm)],
);
