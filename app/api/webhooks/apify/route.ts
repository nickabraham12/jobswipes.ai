import { json } from "@/lib/http";

/**
 * Apify actor-run-finished webhook (used when runs are async). The shell build
 * pulls synchronously, so this acknowledges and is a no-op; wire it to read the
 * finished dataset and continue the pull during the contest window.
 */
export async function POST(req: Request) {
  await req.text().catch(() => "");
  return json({ ok: true });
}
