import { NextResponse } from "next/server";
import {
  createPkcePair,
  googleSsoEnabled,
  hostedUiAuthorizeUrl,
  oauthTempCookieOptions,
  OAUTH_STATE_COOKIE,
  OAUTH_VERIFIER_COOKIE,
  randomState,
} from "@/lib/auth/cognito";
import { appBaseUrl } from "@/lib/env";

/** Only these federated providers may be requested. */
const ALLOWED_PROVIDERS = new Set(["Google"]);

/**
 * Kick off a federated sign-in: redirect the browser to the Cognito Hosted UI
 * authorize endpoint for the chosen provider (currently Google). Cognito runs
 * the provider OAuth, then redirects back to /api/auth/callback with a code.
 *
 * A random `state` and a PKCE verifier are generated and stashed in short-lived
 * httpOnly cookies; /api/auth/callback checks them to defeat Login CSRF and
 * authorization-code injection.
 */
export async function GET(req: Request) {
  const base = appBaseUrl();
  const provider = new URL(req.url).searchParams.get("provider") ?? "Google";

  if (!ALLOWED_PROVIDERS.has(provider)) {
    return NextResponse.redirect(`${base}/login?error=sso&reason=unsupported`);
  }
  if (provider === "Google" && !googleSsoEnabled()) {
    return NextResponse.redirect(`${base}/login?error=sso&reason=disabled`);
  }

  const state = randomState();
  const { verifier, challenge } = createPkcePair();
  const authUrl = hostedUiAuthorizeUrl(provider, `${base}/api/auth/callback`, {
    state,
    codeChallenge: challenge,
  });
  if (!authUrl) return NextResponse.redirect(`${base}/login?error=sso&reason=not_configured`);

  const res = NextResponse.redirect(authUrl);
  res.cookies.set(OAUTH_STATE_COOKIE, state, oauthTempCookieOptions());
  res.cookies.set(OAUTH_VERIFIER_COOKIE, verifier, oauthTempCookieOptions());
  return res;
}
