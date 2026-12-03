import express from 'express';
import { Db } from './db';

export function createApp(db: Db) {
  const app = express();
  app.use(express.json());

  // o Docker e o Caddy usam esta rota para saber se a API está de pé
  app.get('/health', async (_req, res) => {
    try {
      await db.query('SELECT 1');
      res.json({ status: 'ok' });
    } catch {
      res.status(503).json({ status: 'erro', detail: 'banco indisponível' });
    }
  });

  app.post('/events', async (req, res) => {
    const type = req.body?.type;
    if (typeof type !== 'string' || !/^[a-z0-9_.-]{1,50}$/.test(type)) {
      return res.status(400).json({ error: 'type deve ter até 50 caracteres: letras minúsculas, números, ponto, hífen ou underline' });
    }
    const { rows } = await db.query(
      'INSERT INTO events (type) VALUES ($1) RETURNING id, type, created_at AS "createdAt"',
      [type],
    );
    res.status(201).json(rows[0]);
  });

  app.get('/summaries', async (req, res) => {
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    const { rows } = await db.query(
      `SELECT to_char(day, 'YYYY-MM-DD') AS day, type, total
         FROM daily_summaries
        WHERE day > current_date - $1::int
        ORDER BY day DESC, type`,
      [days],
    );
    res.json(rows);
  });

  app.get('/jobs', async (_req, res) => {
    const { rows } = await db.query(
      `SELECT job, status, detail, started_at AS "startedAt", finished_at AS "finishedAt"
         FROM job_runs ORDER BY started_at DESC LIMIT 20`,
    );
    res.json(rows);
  });

  return app;
}
