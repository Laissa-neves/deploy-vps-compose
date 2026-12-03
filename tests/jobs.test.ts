import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { runJob } from '../src/jobs/run';
import { summarizeEvents } from '../src/jobs/summarize';
import { createMigratedDb } from './helpers';

describe('rotinas agendadas', () => {
  it('pode rodar várias vezes sem duplicar os totais', async () => {
    const db = await createMigratedDb();
    await db.query("INSERT INTO events (type) VALUES ('login'), ('login')");

    await runJob(db, 'summarize-events', summarizeEvents);
    await db.query("INSERT INTO events (type) VALUES ('login')");
    await runJob(db, 'summarize-events', summarizeEvents);

    const { rows } = await db.query<{ total: number }>('SELECT total FROM daily_summaries');
    expect(rows).toEqual([{ total: 3 }]);
  });

  it('registra a execução com sucesso', async () => {
    const db = await createMigratedDb();
    const result = await runJob(db, 'summarize-events', summarizeEvents);

    expect(result.status).toBe('ok');
    const jobs = await request(createApp(db)).get('/jobs');
    expect(jobs.body).toHaveLength(1);
    expect(jobs.body[0]).toMatchObject({ job: 'summarize-events', status: 'ok' });
  });

  it('registra o erro quando a rotina falha', async () => {
    const db = await createMigratedDb();
    const result = await runJob(db, 'rotina-quebrada', async () => {
      throw new Error('serviço externo fora do ar');
    });

    expect(result).toEqual({ status: 'error', detail: 'serviço externo fora do ar' });
    const { rows } = await db.query<{ status: string }>('SELECT status FROM job_runs');
    expect(rows).toEqual([{ status: 'error' }]);
  });
});
