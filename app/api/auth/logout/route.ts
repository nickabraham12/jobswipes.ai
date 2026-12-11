import { DEV_USER_COOKIE, SESSION_COOKIE } from "@/lib/auth/cognito";
import { json } from "@/lib/http";

/** Clears the session cookies (Cognito GlobalSignOut would run in real mode). */
export async function POST() {
  const res = json({ ok: true });
  res.cookies.delete(DEV_USER_COOKIE);
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
