const SSO_REASONS: Record<string, string> = {
  disabled: "Google sign-in isn't enabled yet. Use email and password.",
  not_configured: "Google sign-in isn't configured. Use email and password.",
  access_denied: "Google sign-in was cancelled.",
  no_code: "Google didn't complete the sign-in. Please try again.",
  TokenExchangeFailed: "We couldn't finish signing you in with Google. Please try again.",
};

/** Maps `?error=sso&reason=…` (set by /api/auth/callback and /api/auth/oauth) to a user-facing message. */
export function ssoErrorMessage(params: { error?: string | string[]; reason?: string | string[] }): string | null {
  const error = Array.isArray(params.error) ? params.error[0] : params.error;
  if (error !== "sso") return null;
  const reason = (Array.isArray(params.reason) ? params.reason[0] : params.reason) ?? "";
  return SSO_REASONS[reason] ?? "Google sign-in didn't go through. Please try again or use email and password.";
}
