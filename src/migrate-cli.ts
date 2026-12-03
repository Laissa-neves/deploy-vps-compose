import path from 'node:path';
import { Client } from 'pg';
import { requireDatabaseUrl } from './config';
import { runMigrations } from './migrate';

async function main() {
  const client = new Client({ connectionString: requireDatabaseUrl() });
  await client.connect();
  try {
    const ran = await runMigrations(
      {
        query: (sql, params) => client.query(sql, params) as never,
        exec: (sql) => client.query(sql),
      },
      path.join(__dirname, '..', 'migrations'),
    );
    console.log(ran.length ? `migrations aplicadas: ${ran.join(', ')}` : 'banco já está atualizado');
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error('falha nas migrations:', error.message);
  process.exit(1);
});
