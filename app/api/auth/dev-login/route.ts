import { z } from "zod";
import { DEV_USER_COOKIE } from "@/lib/auth/cognito";
import { ensureUser } from "@/lib/auth/user";
import { json, error } from "@/lib/http";

const Body = z.object({ email: z.string().email().optional() });

/**
 * Dev / mock sign-in. Sets a dev-session cookie to the given (or default)
 * email and ensures the user + profile exist. In real mode this is replaced by
 * the Cognito hosted sign-in callback.
 */
export async function POST(req: Request) {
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
