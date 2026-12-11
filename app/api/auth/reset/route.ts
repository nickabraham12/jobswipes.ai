import { z } from "zod";
import {
  AuthError,
  cognitoConfig,
  cognitoConfirmForgotPassword,
  cognitoForgotPassword,
} from "@/lib/auth/cognito";
import { USE_MOCKS } from "@/lib/env";
import { error, json } from "@/lib/http";

const Body = z.object({
  email: z.string().email(),
  code: z.string().optional(),
  password: z.string().min(8).optional(),
});

/**
 * Password reset. With no `code`, starts the flow (Cognito emails a code). With
 * a `code` + new `password`, completes it. In mock/dev mode both steps are a
 * no-op success. The "start" step always returns ok so it never reveals whether
 * an account exists (UserNotFoundException is swallowed).
 */
export async function POST(req: Request) {
  const { email, code, password } = Body.parse(await req.json().catch(() => ({})));
  const config = cognitoConfig();

  if (!config || USE_MOCKS) return json({ ok: true });

  // Step 2: confirm the reset with the emailed code + new password.
  if (code) {
    if (!password) return error(400, "A new password is required.");
    try {
      await cognitoConfirmForgotPassword(email, code, password);
      return json({ ok: true });
    } catch (err) {
      const message = err instanceof AuthError ? err.message : "Could not reset password.";
      return error(400, message);
    }
  }

  // Step 1: request a reset code. Swallow "no such user" to avoid enumeration.
  try {
    await cognitoForgotPassword(email);
  } catch (err) {
    if (!(err instanceof AuthError) || err.code !== "UserNotFoundException") {
      // Re-raise real failures (e.g. rate limiting) so the UI can react.
      const message = err instanceof AuthError ? err.message : "Could not send a reset code.";
      return error(400, message);
    }
  }
  return json({ ok: true });
}
