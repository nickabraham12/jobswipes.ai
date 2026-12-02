// Dependency-free schema runner for container/CI use (no tsx needed).
// Runs each SQL file in its own transaction. Defaults to the three schema
// files so a one-off ECS task can apply the schema to RDS from inside the VPC:
//   node db/apply.cjs
// Honours DATABASE_SSL + NODE_EXTRA_CA_CERTS (set in the image) for RDS TLS.
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { Client } = require("pg");

async function main() {
  const args = process.argv.slice(2);
  const files =
    args.length > 0
      ? args
      : [
          "db/schema-core.sql",
          "db/schema-matching.sql",
          "db/schema-messaging.sql",
        ];

  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");

  const client = new Client({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  });
  await client.connect();

  try {
    for (const file of files) {
      const abs = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
      const sql = readFileSync(abs, "utf8");
      await client.query("begin");
      try {
        await client.query(sql);
        await client.query("commit");
        console.log(`applied ${file}`);
      } catch (error) {
        await client.query("rollback");
        console.error(`failed ${file}: ${error.message}`);
        process.exitCode = 1;
        return;
      }
    }
    console.log("schema apply complete");
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
