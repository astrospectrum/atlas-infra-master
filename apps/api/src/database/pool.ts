import { Pool } from 'pg';

// DB_POOL_MAX caps the pool below the database role's connection limit (k3s deploy sets it).
function poolMaxFromEnv(): number | undefined {
  const raw = Number.parseInt(process.env.DB_POOL_MAX ?? '', 10);
  return Number.isFinite(raw) && raw > 0 ? raw : undefined;
}

export function createPgPool(connectionString: string): Pool {
  const isServerless = Boolean(process.env.VERCEL);
  const max = poolMaxFromEnv();
  return new Pool({
    connectionString,
    ...(isServerless ? { max: 5, idleTimeoutMillis: 10_000 } : {}),
    ...(max ? { max } : {}),
  });
}
