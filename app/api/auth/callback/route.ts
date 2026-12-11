import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  cognitoConfig,
  cognitoExchangeCode,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  SESSION_COOKIE,
  sessionCookieOptions,
  verifyIdToken,
} from "@/lib/auth/cognito";
import { ensureUser } from "@/lib/auth/user";
import { appBaseUrl } from "@/lib/env";

/**
 * Cognito Hosted UI redirect target for the OAuth code flow (Google sign-in).
 * Verifies the `state` against the cookie we set in /api/auth/oauth (CSRF),
 * exchanges the code with the PKCE verifier, verifies the id token, upserts the
 * user, and stores the id token in the js_session cookie.
 */
export async function GET(req: Request) {
  const base = appBaseUrl();
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const config = cognitoConfig();

  const jar = await cookies();
  const expectedState = jar.get(OAUTH_STATE_COOKIE)?.value;
  const verifier = jar.get(OAUTH_VERIFIER_COOKIE)?.value;

  const clearTemp = (res: NextResponse) => {
    res.cookies.set(OAUTH_STATE_COOKIE, "", { path: "/", maxAge: 0 });
    res.cookies.set(OAUTH_VERIFIER_COOKIE, "", { path: "/", maxAge: 0 });
    return res;
  };

  if (url.searchParams.get("error") || !code || !config) {
    const reason = url.searchParams.get("error") ?? (!code ? "no_code" : "not_configured");
    console.error("[auth/callback] rejected:", reason, url.searchParams.get("error_description") ?? "");
    return clearTemp(NextResponse.redirect(`${base}/login?error=sso&reason=${encodeURIComponent(reason)}`));
  }

  // CSRF: the returned state must match the one we issued (single use).
  if (!returnedState || !expectedState || returnedState !== expectedState) {
    console.error("[auth/callback] state mismatch");
    return clearTemp(NextResponse.redirect(`${base}/login?error=sso&reason=state`));
  }

  try {
    const idToken = await cognitoExchangeCode(code, `${base}/api/auth/callback`, verifier);
    const claims = await verifyIdToken(config, idToken);
    if (!claims.email) throw new Error("Google did not return an email address.");
    await ensureUser(claims.email, claims.name, claims.sub);
    const res = NextResponse.redirect(`${base}/campaigns`);
    res.cookies.set(SESSION_COOKIE, idToken, sessionCookieOptions());
    return clearTemp(res);
  } catch (err) {
    const code = (err as { code?: string })?.code ?? "exchange_failed";
    console.error("[auth/callback] failed:", code, (err as Error)?.message);
    return clearTemp(NextResponse.redirect(`${base}/login?error=sso&reason=${encodeURIComponent(code)}`));
  }
}
