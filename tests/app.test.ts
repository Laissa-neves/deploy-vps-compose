import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { runJob } from '../src/jobs/run';
import { summarizeEvents } from '../src/jobs/summarize';
import { createMigratedDb } from './helpers';

describe('API', () => {
  it('health responde ok com o banco de pé', async () => {
    const app = createApp(await createMigratedDb());
    const response = await request(app).get('/health');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
  });

  it('health responde 503 quando o banco falha', async () => {
    const app = createApp({
      query: async () => {
        throw new Error('conexão recusada');
      },
      exec: async () => undefined,
    });
    expect((await request(app).get('/health')).status).toBe(503);
  });

  it('registra evento e recusa tipo inválido', async () => {
    const app = createApp(await createMigratedDb());

    const created = await request(app).post('/events').send({ type: 'pedido.criado' });
    expect(created.status).toBe(201);
    expect(created.body.type).toBe('pedido.criado');

    expect((await request(app).post('/events').send({ type: 'Tipo Inválido!' })).status).toBe(400);
    expect((await request(app).post('/events').send({})).status).toBe(400);
  });

  it('lista os totais consolidados pela rotina', async () => {
    const db = await createMigratedDb();
    const app = createApp(db);
    for (const type of ['pedido.criado', 'pedido.criado', 'pedido.pago']) {
      await request(app).post('/events').send({ type });
    }
    expect((await request(app).get('/summaries')).body).toEqual([]);

    await runJob(db, 'summarize-events', summarizeEvents);

    const response = await request(app).get('/summaries');
    expect(response.body.map((row: { type: string; total: number }) => [row.type, row.total])).toEqual([
      ['pedido.criado', 2],
      ['pedido.pago', 1],
    ]);
  });
});
