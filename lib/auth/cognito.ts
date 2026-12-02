import "server-only";

import { createRemoteJWKSet, jwtVerify } from "jose";

export const SESSION_COOKIE = "js_session";
export const DEV_USER_COOKIE = "js_dev_email";

export type CognitoConfig = {
  issuer: string;
  clientId: string;
};

export function cognitoConfig(): CognitoConfig | null {
  const issuer = process.env.COGNITO_ISSUER;
  const clientId = process.env.COGNITO_CLIENT_ID;
  if (!issuer || !clientId) return null;
  return { issuer, clientId };
}

const jwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function jwks(issuer: string) {
  let set = jwksCache.get(issuer);
  if (!set) {
    set = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));
    jwksCache.set(issuer, set);
  }
  return set;
}

export type Claims = { sub: string; email?: string; name?: string };

/** Verify a Cognito id token and return its claims. Throws on any failure. */
export async function verifyIdToken(config: CognitoConfig, token: string): Promise<Claims> {
  const { payload } = await jwtVerify(token, jwks(config.issuer), {
    issuer: config.issuer,
    audience: config.clientId,
  });
  return {
    sub: String(payload.sub),
    email: typeof payload.email === "string" ? payload.email : undefined,
    name: typeof payload.name === "string" ? payload.name : undefined,
  };
}
