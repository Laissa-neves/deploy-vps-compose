import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runMigrations } from '../src/migrate';
import { createTestDb, MIGRATIONS_DIR } from './helpers';

function tempDir(files: Record<string, string>) {
  const dir = mkdtempSync(path.join(tmpdir(), 'migrations-'));
  for (const [name, sql] of Object.entries(files)) {
    writeFileSync(path.join(dir, name), sql);
  }
  return dir;
}

describe('migrations', () => {
  it('aplica os arquivos em ordem e registra cada um', async () => {
    const db = createTestDb();
    const ran = await runMigrations(db, MIGRATIONS_DIR);

    expect(ran).toEqual([
      '001_create_events.sql',
      '002_create_daily_summaries.sql',
      '003_create_job_runs.sql',
    ]);
    const { rows } = await db.query('SELECT name FROM schema_migrations ORDER BY name');
    expect(rows).toHaveLength(3);
  });

  it('não reaplica o que já rodou', async () => {
    const db = createTestDb();
    await runMigrations(db, MIGRATIONS_DIR);
    expect(await runMigrations(db, MIGRATIONS_DIR)).toEqual([]);
  });

  it('aplica só a migration nova', async () => {
    const db = createTestDb();
    const dir = tempDir({ '001_a.sql': 'CREATE TABLE a (id int);' });
    await runMigrations(db, dir);

    writeFileSync(path.join(dir, '002_b.sql'), 'CREATE TABLE b (id int);');
    expect(await runMigrations(db, dir)).toEqual(['002_b.sql']);
  });

  it('recusa migration alterada depois de aplicada', async () => {
    const db = createTestDb();
    const dir = tempDir({ '001_a.sql': 'CREATE TABLE a (id int);' });
    await runMigrations(db, dir);

    writeFileSync(path.join(dir, '001_a.sql'), 'CREATE TABLE a (id bigint);');
    await expect(runMigrations(db, dir)).rejects.toThrow('foi alterada depois de aplicada');
  });

  it('desfaz a migration que falha e não a registra', async () => {
    const db = createTestDb();
    const dir = tempDir({
      '001_a.sql': 'CREATE TABLE a (id int);',
      '002_quebrada.sql': 'CREATE TABLE b (id int); SELECT * FROM tabela_que_nao_existe;',
    });

    await expect(runMigrations(db, dir)).rejects.toThrow();

    const { rows } = await db.query<{ name: string }>('SELECT name FROM schema_migrations');
    expect(rows.map((row) => row.name)).toEqual(['001_a.sql']);
    await expect(db.query('SELECT 1 FROM b')).rejects.toThrow();
  });
});
