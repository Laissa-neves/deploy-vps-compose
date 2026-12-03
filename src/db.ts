import { Pool } from 'pg';

// o mínimo que a aplicação precisa do banco; nos testes quem implementa é o PGlite
export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<{ rows: T[] }>;
  exec(sql: string): Promise<unknown>;
}

export function createPool(connectionString: string): Db & { end(): Promise<void> } {
  const pool = new Pool({ connectionString });
  return {
    query: (sql, params) => pool.query(sql, params) as never,
    exec: (sql) => pool.query(sql),
    end: () => pool.end(),
  };
}
