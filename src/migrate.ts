import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { Db } from './db';

const CONTROL_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    name       text PRIMARY KEY,
    checksum   text NOT NULL,
    applied_at timestamptz NOT NULL DEFAULT now()
  )`;

// aplica, em ordem, os arquivos .sql que ainda não rodaram; precisa de uma conexão única por causa da transação
export async function runMigrations(db: Db, dir: string): Promise<string[]> {
  await db.exec(CONTROL_TABLE);

  const { rows } = await db.query<{ name: string; checksum: string }>(
    'SELECT name, checksum FROM schema_migrations',
  );
  const applied = new Map(rows.map((row) => [row.name, row.checksum]));
  const files = readdirSync(dir)
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const ran: string[] = [];
  for (const file of files) {
    const sql = readFileSync(path.join(dir, file), 'utf8');
    const checksum = createHash('sha256').update(sql).digest('hex');

    const previous = applied.get(file);
    if (previous) {
      // migration aplicada não se edita: a correção entra em um arquivo novo
      if (previous !== checksum) {
        throw new Error(`a migration ${file} foi alterada depois de aplicada`);
      }
      continue;
    }

    await db.exec('BEGIN');
    try {
      await db.exec(sql);
      await db.query('INSERT INTO schema_migrations (name, checksum) VALUES ($1, $2)', [
        file,
        checksum,
      ]);
      await db.exec('COMMIT');
    } catch (error) {
      await db.exec('ROLLBACK');
      throw error;
    }
    ran.push(file);
  }
  return ran;
}
