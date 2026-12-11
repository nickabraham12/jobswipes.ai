import { Client } from "pg";

/** Truncates all app tables (keeps the schema). */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  const c = new Client({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: true } : undefined,
  });
  await c.connect();
  try {
    await c.query(
      `truncate users, profiles, email_accounts, oauth_states, campaigns, jobs,
       companies, matches, messages, conversations, provider_calls, bad_emails,
       webhook_events restart identity cascade`,
    );
    console.log("reset complete.");
  } finally {
    await c.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
