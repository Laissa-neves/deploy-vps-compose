import cron from 'node-cron';
import { config, requireDatabaseUrl } from './config';
import { createPool } from './db';
import { runJob } from './jobs/run';
import { summarizeEvents } from './jobs/summarize';

const db = createPool(requireDatabaseUrl());

if (!cron.validate(config.summaryCron)) {
  throw new Error(`SUMMARY_CRON inválido: ${config.summaryCron}`);
}

const task = cron.schedule(config.summaryCron, async () => {
  try {
    const result = await runJob(db, 'summarize-events', summarizeEvents);
    console.log(`summarize-events: ${result.status} (${result.detail})`);
  } catch (error) {
    console.error('não foi possível registrar a execução:', error);
  }
});

console.log(`rotinas agendadas ativas (${config.summaryCron})`);

process.on('SIGTERM', () => {
  task.stop();
  db.end().finally(() => process.exit(0));
});
