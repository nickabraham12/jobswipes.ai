import "server-only";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { cognitoConfig, DEV_USER_COOKIE, SESSION_COOKIE, verifyIdToken } from "@/lib/auth/cognito";
import { ensureUser, type User } from "@/lib/auth/user";
import { USE_MOCKS } from "@/lib/env";

export class NotAuthenticated extends Error {
  constructor(message = "Not authenticated") {
    super(message);
    this.name = "NotAuthenticated";
  }
}

/**
 * The single seam every request uses to learn who is asking.
 *
 * Real mode: identity comes from a verified Cognito id token cookie.
 * Mock / dev mode: identity comes from a dev-email cookie, falling back to
 * AUTH_DEV_SIGN_IN_AS so the seeded demo is visible without signing in.
 */
const resolve = cache(async (): Promise<User> => {
  const jar = await cookies();
  const config = cognitoConfig();

  // Fail closed in production: never trust the unsigned dev cookie there. If
  // real Cognito auth isn't configured in a production deploy, refuse rather
  // than silently falling back to a forgeable dev session (account takeover).
  if (process.env.NODE_ENV === "production" && (!config || USE_MOCKS)) {
    throw new NotAuthenticated("Authentication is not configured");
  }

  if (config && !USE_MOCKS) {
    const token = jar.get(SESSION_COOKIE)?.value;
    if (!token) throw new NotAuthenticated();
    let claims;
    try {
      claims = await verifyIdToken(config, token);
    } catch {
      throw new NotAuthenticated("Session token is invalid or expired");
    }
    if (!claims.email) throw new NotAuthenticated("Token carries no email claim");
    return ensureUser(claims.email, claims.name, claims.sub);
  }

  // Dev / mock session.
  const email = jar.get(DEV_USER_COOKIE)?.value || process.env.AUTH_DEV_SIGN_IN_AS;
  if (!email) throw new NotAuthenticated("No dev session. Sign in to continue.");
  return ensureUser(email);
});

/** Current user, or throw NotAuthenticated. Deduped per request. */
export const getCurrentUser = cache(async (): Promise<User> => resolve());

/** API-friendly: current user or null (no redirect). */
export async function getUserOrNull(): Promise<User | null> {
  try {
    return await getCurrentUser();
  } catch {
    return null;
  }
}

/** Page-facing: redirects to /login when unauthenticated. */
export async function requireUser(): Promise<User> {
  try {
    return await getCurrentUser();
  } catch {
    redirect("/login");
  }
}
