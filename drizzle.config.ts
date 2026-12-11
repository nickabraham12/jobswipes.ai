import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next, so load .env.local manually if present.
try {
  process.loadEnvFile(".env.local");
} catch {
  // CI provides DATABASE_URL from the environment.
}

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local.");
}

export default defineConfig({
  dialect: "postgresql",
  schema: "./lib/db/schema.ts",
  out: "./db/migrations",
  dbCredentials: { url: process.env.DATABASE_URL },
  casing: "snake_case",
  verbose: true,
  strict: true,
});
