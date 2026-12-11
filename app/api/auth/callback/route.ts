import { NextResponse } from "next/server";
import { SESSION_COOKIE, cognitoConfig, cognitoExchangeCode, verifyIdToken } from "@/lib/auth/cognito";
import { ensureUser } from "@/lib/auth/user";
import { appBaseUrl } from "@/lib/env";

/**
 * Cognito Hosted UI redirect target for the OAuth code flow (Google sign-in).
 * Exchanges the code for tokens, verifies the id token, upserts the user, and
 * stores the id token in the js_session cookie (same session as email+password).
 */
export async function GET(req: Request) {
  const base = appBaseUrl();
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const config = cognitoConfig();

  if (url.searchParams.get("error") || !code || !config) {
    const reason = url.searchParams.get("error") ?? (!code ? "no_code" : "not_configured");
    console.error("[auth/callback] rejected:", reason, url.searchParams.get("error_description") ?? "");
    return NextResponse.redirect(`${base}/login?error=sso&reason=${encodeURIComponent(reason)}`);
  }

  try {
    const idToken = await cognitoExchangeCode(code, `${base}/api/auth/callback`);
    const claims = await verifyIdToken(config, idToken);
    if (!claims.email) throw new Error("Google did not return an email address.");
    await ensureUser(claims.email, claims.name, claims.sub);
    const res = NextResponse.redirect(`${base}/campaigns`);
    res.cookies.set(SESSION_COOKIE, idToken, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60,
    });
    return res;
  } catch (err) {
    const code = (err as { code?: string })?.code ?? "exchange_failed";
    console.error("[auth/callback] failed:", code, (err as Error)?.message);
    return NextResponse.redirect(`${base}/login?error=sso&reason=${encodeURIComponent(code)}`);
  }
}
