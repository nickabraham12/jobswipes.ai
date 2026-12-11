import { json, error } from "@/lib/http";
import { dispatchWebhook } from "@/lib/jobs/dispatch";
import { UNIPILE_WEBHOOK_SECRET_HEADER, parseUnipileWebhook, verifyUnipileSecret } from "@/lib/providers/unipile";

/**
 * Unipile webhook: email.new, account.status.*, account.remove.
 * Verify the shared-secret header, return 2xx fast, then process in the
 * background (idempotent on the email id). In mock mode the check is skipped.
 */
export async function POST(req: Request) {
  const raw = await req.text();

  if (!verifyUnipileSecret(req.headers.get(UNIPILE_WEBHOOK_SECRET_HEADER))) {
    return error(401, "invalid signature");
  }

  let parsed;
  try {
    parsed = parseUnipileWebhook(JSON.parse(raw));
  } catch {
    return error(400, "bad payload");
  }

  // Fire-and-forget: handling is idempotent, so a retry is safe.
  void dispatchWebhook(parsed).catch((e) => console.error("webhook processing failed", e));
  return json({ ok: true });
}
