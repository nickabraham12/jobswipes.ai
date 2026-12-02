import { Pool, type PoolClient, type QueryResultRow } from "pg";

/**
 * A single shared pg Pool. We author the schema as SQL (see db/schema-*.sql),
 * so the app talks to Postgres through small typed query helpers rather than an
 * ORM query builder. Drizzle models (lib/db/schema.ts) exist for db:studio.
 */
declare global {
  var __jobswipePool: Pool | undefined;
}

export function getPool(): Pool {
  if (!global.__jobswipePool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set.");
    global.__jobswipePool = new Pool({
      connectionString,
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
      max: 10,
    });
  }
  return global.__jobswipePool;
}

/** Run a query and return all rows. */
export async function many<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const res = await getPool().query<T>(text, params as never[]);
  return res.rows;
}

/** Run a query and return the first row, or null. */
export async function one<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const res = await getPool().query<T>(text, params as never[]);
  return res.rows[0] ?? null;
}

/** Run a statement, ignore the rows. */
export async function exec(text: string, params: unknown[] = []): Promise<void> {
  await getPool().query(text, params as never[]);
}

/** Run a function inside a transaction. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (err) {
    await client.query("rollback");
    throw err;
  } finally {
    client.release();
  }
}
