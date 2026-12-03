import { Db } from '../db';

// recalcula os totais de hoje e de ontem; rodar duas vezes dá o mesmo resultado
export async function summarizeEvents(db: Db): Promise<string> {
  const { rows } = await db.query(
    `INSERT INTO daily_summaries (day, type, total)
     SELECT created_at::date, type, count(*)::int
       FROM events
      WHERE created_at >= current_date - 1
      GROUP BY 1, 2
     ON CONFLICT (day, type)
     DO UPDATE SET total = EXCLUDED.total, updated_at = now()
     RETURNING day`,
  );
  return `${rows.length} linha(s) consolidada(s)`;
}
