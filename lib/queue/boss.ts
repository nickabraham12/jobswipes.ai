import PgBoss from "pg-boss";

/**
 * Shared pg-boss instance (Postgres-backed queue). Used by the worker to run
 * jobs and, when INLINE_JOBS=false, by the web app to enqueue them.
 */
let boss: PgBoss | null = null;

export async function getBoss(): Promise<PgBoss> {
  if (!boss) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error("DATABASE_URL is not set.");
    boss = new PgBoss({ connectionString, schema: "pgboss" });
    boss.on("error", (err) => console.error("pg-boss error", err));
    await boss.start();
  }
  return boss;
}
