import 'dotenv/config';

export const config = {
  port: Number(process.env.PORT) || 3000,
  databaseUrl: process.env.DATABASE_URL ?? '',
  summaryCron: process.env.SUMMARY_CRON ?? '*/5 * * * *',
};

export function requireDatabaseUrl(): string {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL não definida');
  }
  return config.databaseUrl;
}
