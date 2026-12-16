import { drizzle as drizzlePg, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';
import * as schema from './schema.js';

export type Banco = NodePgDatabase<typeof schema>;

export const pastaMigracoes = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'drizzle');

export interface ConexaoBanco {
  db: Banco;
  ping: () => Promise<void>;
  fechar: () => Promise<void>;
  migrar: () => Promise<void>;
}

/** Postgres de verdade (produção e desenvolvimento). */
export function conectarPostgres(url: string): ConexaoBanco {
  const pool = new pg.Pool({ connectionString: url, max: 10, idleTimeoutMillis: 30000 });
  const db = drizzlePg(pool, { schema });
  return {
    db,
    ping: async () => {
      await pool.query('select 1');
    },
    fechar: () => pool.end(),
    migrar: () => migratePg(db, { migrationsFolder: pastaMigracoes }),
  };
}

/**
 * Postgres em memória (PGlite, WASM), para testes e para rodar sem instalar nada.
 * Os dados somem quando o processo termina.
 */
export async function conectarEmMemoria(): Promise<ConexaoBanco> {
  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  const cliente = new PGlite();
  const db = drizzle(cliente, { schema }) as unknown as Banco;
  return {
    db,
    ping: async () => {
      await cliente.query('select 1');
    },
    fechar: () => cliente.close(),
    migrar: () => migrate(drizzle(cliente, { schema }), { migrationsFolder: pastaMigracoes }),
  };
}
