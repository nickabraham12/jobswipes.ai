import { exec } from "@/lib/db/client";

/**
 * Log every provider call with its cost to provider_calls (scope rule). Never
 * throws into the caller - a logging failure must not fail the real work.
 */
export async function logProviderCall(opts: {
  userId?: string | null;
  provider: string;
  endpoint: string;
  creditsUsed?: number;
  costUsd?: number;
  status?: string;
}): Promise<void> {
  try {
    await exec(
      `insert into provider_calls (user_id, provider, endpoint, credits_used, cost_usd, status)
       values ($1,$2,$3,$4,$5,$6)`,
      [
        opts.userId ?? null,
        opts.provider,
        opts.endpoint,
        opts.creditsUsed ?? 0,
        opts.costUsd ?? 0,
        opts.status ?? "ok",
      ],
    );
  } catch (err) {
    console.error("provider_calls log failed", err);
  }
}
