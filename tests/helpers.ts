import { PGlite } from '@electric-sql/pglite';
import path from 'node:path';
import { Db } from '../src/db';
import { runMigrations } from '../src/migrate';

export const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

// PostgreSQL de verdade rodando em memória, sem precisar de Docker nos testes
export function createTestDb(): Db {
  const pg = new PGlite();
  return {
    query: (sql, params) => pg.query(sql, params) as never,
    exec: (sql) => pg.exec(sql),
  };
}

export async function createMigratedDb(): Promise<Db> {
  const db = createTestDb();
  await runMigrations(db, MIGRATIONS_DIR);
  return db;
}
