import { z } from "zod";
import {
  AuthError,
  cognitoConfig,
  cognitoSignIn,
  DEV_USER_COOKIE,
  SESSION_COOKIE,
  verifyIdToken,
} from "@/lib/auth/cognito";
import { ensureUser } from "@/lib/auth/user";
import { USE_MOCKS } from "@/lib/env";
import { error, json } from "@/lib/http";

const Body = z.object({ email: z.string().email(), password: z.string().optional() });

/**
 * Email + password sign-in. In real mode (Cognito configured, mocks off) this
 * verifies against the Cognito user pool and stores the id token in the
 * js_session cookie. In mock/dev mode it falls back to a dev session so local
 * development keeps working without credentials.
 */
export async function POST(req: Request) {
  const { email, password } = Body.parse(await req.json().catch(() => ({})));
  const config = cognitoConfig();

  if (config && !USE_MOCKS) {
    if (!password) return error(400, "Password is required.");
    try {
      const idToken = await cognitoSignIn(email, password);
      const claims = await verifyIdToken(config, idToken);
      await ensureUser(claims.email ?? email, claims.name, claims.sub);
      const res = json({ ok: true });
      res.cookies.set(SESSION_COOKIE, idToken, {
        httpOnly: true,
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60,
      });
      return res;
    } catch (err) {
      if (err instanceof AuthError && err.code === "UserNotConfirmedException") {
        return json({ ok: false, needsConfirmation: true });
      }
      const message = err instanceof AuthError ? err.message : "Sign-in failed.";
      return error(401, message);
    }
  }

  // Dev / mock session.
  const devEmail = email || process.env.AUTH_DEV_SIGN_IN_AS || "sam@example.com";
  const user = await ensureUser(devEmail);
  const res = json({ ok: true, user });
  res.cookies.set(DEV_USER_COOKIE, devEmail, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
