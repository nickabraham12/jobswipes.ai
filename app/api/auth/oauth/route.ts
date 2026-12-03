import { NextResponse } from "next/server";
import { googleSsoEnabled, hostedUiAuthorizeUrl } from "@/lib/auth/cognito";
import { appBaseUrl } from "@/lib/env";

/**
 * Kick off a federated sign-in: redirect the browser to the Cognito Hosted UI
 * authorize endpoint for the chosen provider (currently Google). Cognito runs
 * the provider OAuth, then redirects back to /api/auth/callback with a code.
 */
export async function GET(req: Request) {
  const base = appBaseUrl();
  const provider = new URL(req.url).searchParams.get("provider") ?? "Google";

  if (provider === "Google" && !googleSsoEnabled()) {
    return NextResponse.redirect(`${base}/login?error=sso&reason=disabled`);
  }

  const authUrl = hostedUiAuthorizeUrl(provider, `${base}/api/auth/callback`);
  if (!authUrl) return NextResponse.redirect(`${base}/login?error=sso&reason=not_configured`);
  return NextResponse.redirect(authUrl);
}
