import { createApp } from './app';
import { config, requireDatabaseUrl } from './config';
import { createPool } from './db';

const db = createPool(requireDatabaseUrl());
const server = createApp(db).listen(config.port, () => {
  console.log(`API na porta ${config.port}`);
});

// o docker stop manda SIGTERM: termina as requisições em andamento antes de sair
process.on('SIGTERM', () => {
  server.close(() => {
    db.end().finally(() => process.exit(0));
  });
});
