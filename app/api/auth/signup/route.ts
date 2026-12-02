import { z } from "zod";
import {
  AuthError,
  cognitoConfig,
  cognitoSignUp,
  DEV_USER_COOKIE,
} from "@/lib/auth/cognito";
import { ensureUser } from "@/lib/auth/user";
import { USE_MOCKS } from "@/lib/env";
import { error, json } from "@/lib/http";

const Body = z.object({
  email: z.string().email(),
  password: z.string().min(8),
});

/**
 * Create an account. Real mode registers the user in Cognito and asks the
 * client to collect the emailed confirmation code. Mock/dev mode just starts a
 * dev session so local development works without credentials.
 */
export async function POST(req: Request) {
  const { email, password } = Body.parse(await req.json().catch(() => ({})));
  const config = cognitoConfig();

  if (config && !USE_MOCKS) {
    try {
      const { confirmed } = await cognitoSignUp(email, password);
      return json({ ok: true, needsConfirmation: !confirmed });
    } catch (err) {
      const message = err instanceof AuthError ? err.message : "Sign-up failed.";
      return error(400, message);
    }
  }

  // Dev / mock: create the user + profile and start a dev session.
  const user = await ensureUser(email);
  const res = json({ ok: true, needsConfirmation: false, user });
  res.cookies.set(DEV_USER_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
