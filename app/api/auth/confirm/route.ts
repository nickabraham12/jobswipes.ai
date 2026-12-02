import { z } from "zod";
import {
  AuthError,
  cognitoConfig,
  cognitoConfirm,
  cognitoResend,
} from "@/lib/auth/cognito";
import { USE_MOCKS } from "@/lib/env";
import { error, json } from "@/lib/http";

const Body = z.object({
  email: z.string().email(),
  code: z.string().optional(),
  resend: z.boolean().optional(),
});

/**
 * Confirm a new account with the emailed verification code (or resend it).
 * In mock/dev mode there is nothing to confirm, so this is a no-op success.
 */
export async function POST(req: Request) {
  const { email, code, resend } = Body.parse(await req.json().catch(() => ({})));
  const config = cognitoConfig();

  if (!config || USE_MOCKS) return json({ ok: true });

  try {
    if (resend) {
      await cognitoResend(email);
      return json({ ok: true, resent: true });
    }
    if (!code) return error(400, "Confirmation code is required.");
    await cognitoConfirm(email, code);
    return json({ ok: true });
  } catch (err) {
    const message = err instanceof AuthError ? err.message : "Confirmation failed.";
    return error(400, message);
  }
}
