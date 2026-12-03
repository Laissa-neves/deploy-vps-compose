import { Db } from '../db';

// executa a rotina e deixa o resultado registrado, com sucesso ou com erro
export async function runJob(db: Db, name: string, job: (db: Db) => Promise<string>) {
  const startedAt = new Date();
  let status = 'ok';
  let detail: string;
  try {
    detail = await job(db);
  } catch (error) {
    status = 'error';
    detail = error instanceof Error ? error.message : String(error);
  }
  await db.query(
    'INSERT INTO job_runs (job, status, detail, started_at) VALUES ($1, $2, $3, $4)',
    [name, status, detail, startedAt],
  );
  return { status, detail };
}
