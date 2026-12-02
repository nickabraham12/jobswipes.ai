import { readFile } from "node:fs/promises";
import { Client } from "pg";

/**
 * Applies hand-written SQL files, each in its own transaction. The schema in
 * db/schema-*.sql is the source of truth (see AGENTS.md).
 *
 *   npm run db:apply db/schema-core.sql db/schema-matching.sql ...
 */
async function main() {
  const files = process.argv.slice(2);
  if (files.length === 0) {
    console.error("usage: tsx db/apply.ts <file.sql> [more.sql ...]");
    process.exit(1);
  }

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");

  const client = new Client({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  });
  await client.connect();

  try {
    for (const file of files) {
      const sql = await readFile(file, "utf8");
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("commit");
        console.log(`applied ${file}`);
      } catch (error) {
        await client.query("rollback");
        console.error(`failed ${file}: ${(error as Error).message}`);
        process.exitCode = 1;
        return;
      }
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
