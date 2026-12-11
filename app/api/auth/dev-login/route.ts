import { z } from "zod";
import { DEV_USER_COOKIE } from "@/lib/auth/cognito";
import { ensureUser } from "@/lib/auth/user";
import { json, error } from "@/lib/http";
import { USE_MOCKS } from "@/lib/env";

const Body = z.object({ email: z.string().email().optional() });

/**
 * Dev / mock sign-in. Sets a dev-session cookie to the given (or default)
 * email and ensures the user + profile exist. In real mode this is replaced by
 * the Cognito hosted sign-in callback.
 *
 * Hard-gated: this endpoint does not exist outside mock mode / production. It
 * must never be reachable in a deployed real-auth environment, where it would
 * otherwise allow unauthenticated user enumeration and account creation.
 */
export async function POST(req: Request) {
  if (!USE_MOCKS || process.env.NODE_ENV === "production") {
    return error(404, "not found");
  }

  const body = Body.parse(await req.json().catch(() => ({})));
  const email = body.email || process.env.AUTH_DEV_SIGN_IN_AS || "sam@example.com";
  const user = await ensureUser(email);
  if (!user) return error(500, "could not create user");
  const res = json({ ok: true, user });
  res.cookies.set(DEV_USER_COOKIE, email, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
