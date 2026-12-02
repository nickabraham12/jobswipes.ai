import { json, error } from "@/lib/http";
import { dispatchWebhook } from "@/lib/jobs/dispatch";
import { parseUnipileWebhook, verifyUnipileSignature } from "@/lib/providers/unipile";

/**
 * Unipile webhook: email.new, email.new.bounce, account.status.*, account.remove.
 * Verify the signature, return 2xx fast, then process in the background
 * (idempotent on the email id). In mock mode the signature check is skipped.
 */
export async function POST(req: Request) {
  const raw = await req.text();
  const signature = req.headers.get("unipile-signature");
  const timestamp = req.headers.get("unipile-timestamp");

  if (!verifyUnipileSignature(raw, signature, timestamp)) {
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
