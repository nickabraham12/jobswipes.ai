/**
 * Central environment helpers. USE_MOCKS defaults to true so the whole app runs
 * with no external credentials (see .env.example / AGENTS.md).
 */
export const USE_MOCKS = process.env.USE_MOCKS !== "false";

export function appBaseUrl(): string {
  return process.env.APP_BASE_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
}

export function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`Missing required env var ${name}`);
  return v;
}
