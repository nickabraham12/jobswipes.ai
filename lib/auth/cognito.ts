import "server-only";

import { createHmac } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";
import {
  CognitoIdentityProviderClient,
  ConfirmSignUpCommand,
  InitiateAuthCommand,
  ResendConfirmationCodeCommand,
  SignUpCommand,
} from "@aws-sdk/client-cognito-identity-provider";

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

export type HostedUiConfig = { domain: string; clientId: string; clientSecret?: string };

/** Cognito Hosted UI config (OAuth code flow for Google sign-in). */
export function hostedUiConfig(): HostedUiConfig | null {
  const domain = process.env.COGNITO_DOMAIN?.replace(/\/$/, "");
  const clientId = process.env.COGNITO_CLIENT_ID;
  if (!domain || !clientId) return null;
  return { domain, clientId, clientSecret: process.env.COGNITO_CLIENT_SECRET };
}

/** True when a federated IdP (Google) is wired up for Hosted UI sign-in. */
export function googleSsoEnabled(): boolean {
  return process.env.GOOGLE_SSO_ENABLED === "true" && Boolean(hostedUiConfig());
}

/** Build the Hosted UI authorize URL for a federated identity provider. */
export function hostedUiAuthorizeUrl(provider: string, redirectUri: string): string | null {
  const cfg = hostedUiConfig();
  if (!cfg) return null;
  const params = new URLSearchParams({
    response_type: "code",
    client_id: cfg.clientId,
    redirect_uri: redirectUri,
    scope: "openid email profile",
    identity_provider: provider,
  });
  return `${cfg.domain}/oauth2/authorize?${params.toString()}`;
}

/** Exchange an authorization code for tokens; returns the id token. */
export async function cognitoExchangeCode(code: string, redirectUri: string): Promise<string> {
  const cfg = hostedUiConfig();
  if (!cfg) throw new AuthError("Hosted UI is not configured.", "NotConfigured");
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    client_id: cfg.clientId,
    code,
    redirect_uri: redirectUri,
  });
  const headers: Record<string, string> = { "content-type": "application/x-www-form-urlencoded" };
  if (cfg.clientSecret) {
    headers.authorization = `Basic ${Buffer.from(`${cfg.clientId}:${cfg.clientSecret}`).toString("base64")}`;
  }
  const res = await fetch(`${cfg.domain}/oauth2/token`, { method: "POST", headers, body });
  if (!res.ok) throw new AuthError(`Token exchange failed (${res.status}).`, "TokenExchangeFailed");
  const out = (await res.json()) as { id_token?: string };
  if (!out.id_token) throw new AuthError("No id token returned.", "NoToken");
  return out.id_token;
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

// --- Email + password auth against Cognito (server-side InitiateAuth) --------

type AuthClientConfig = { clientId: string; clientSecret?: string; region: string };

function authClientConfig(): AuthClientConfig | null {
  const clientId = process.env.COGNITO_CLIENT_ID;
  // COGNITO_ISSUER looks like https://cognito-idp.<region>.amazonaws.com/<pool>
  const region =
    process.env.AWS_REGION ||
    process.env.COGNITO_ISSUER?.match(/cognito-idp\.([^.]+)\./)?.[1] ||
    undefined;
  if (!clientId || !region) return null;
  return { clientId, clientSecret: process.env.COGNITO_CLIENT_SECRET, region };
}

let idpClient: CognitoIdentityProviderClient | null = null;
function idp(region: string): CognitoIdentityProviderClient {
  if (!idpClient) idpClient = new CognitoIdentityProviderClient({ region });
  return idpClient;
}

/** Cognito requires a SECRET_HASH when the app client has a secret. */
function secretHash(cfg: AuthClientConfig, username: string): string | undefined {
  if (!cfg.clientSecret) return undefined;
  return createHmac("sha256", cfg.clientSecret)
    .update(username + cfg.clientId)
    .digest("base64");
}

export class AuthError extends Error {
  constructor(
    message: string,
    readonly code: string,
  ) {
    super(message);
    this.name = "AuthError";
  }
}

function toAuthError(err: unknown): AuthError {
  const name = (err as { name?: string })?.name ?? "UnknownError";
  const map: Record<string, string> = {
    NotAuthorizedException: "Incorrect email or password.",
    UserNotFoundException: "Incorrect email or password.",
    UserNotConfirmedException: "Please confirm your email first.",
    UsernameExistsException: "An account with this email already exists.",
    InvalidPasswordException: "Password does not meet the requirements.",
    CodeMismatchException: "That confirmation code is incorrect.",
    ExpiredCodeException: "That confirmation code has expired.",
    LimitExceededException: "Too many attempts. Please try again shortly.",
  };
  return new AuthError(map[name] ?? (err as Error)?.message ?? "Authentication failed.", name);
}

/** Sign in with email + password; returns the verified id token. */
export async function cognitoSignIn(email: string, password: string): Promise<string> {
  const cfg = authClientConfig();
  if (!cfg) throw new AuthError("Auth is not configured.", "NotConfigured");
  try {
    const out = await idp(cfg.region).send(
      new InitiateAuthCommand({
        AuthFlow: "USER_PASSWORD_AUTH",
        ClientId: cfg.clientId,
        AuthParameters: {
          USERNAME: email,
          PASSWORD: password,
          ...(secretHash(cfg, email) ? { SECRET_HASH: secretHash(cfg, email)! } : {}),
        },
      }),
    );
    const idToken = out.AuthenticationResult?.IdToken;
    if (!idToken) throw new AuthError("No session returned.", "NoToken");
    return idToken;
  } catch (err) {
    throw toAuthError(err);
  }
}

/** Register a new email + password user. Returns whether it is already confirmed. */
export async function cognitoSignUp(email: string, password: string): Promise<{ confirmed: boolean }> {
  const cfg = authClientConfig();
  if (!cfg) throw new AuthError("Auth is not configured.", "NotConfigured");
  try {
    const out = await idp(cfg.region).send(
      new SignUpCommand({
        ClientId: cfg.clientId,
        Username: email,
        Password: password,
        UserAttributes: [{ Name: "email", Value: email }],
        ...(secretHash(cfg, email) ? { SecretHash: secretHash(cfg, email)! } : {}),
      }),
    );
    return { confirmed: Boolean(out.UserConfirmed) };
  } catch (err) {
    throw toAuthError(err);
  }
}

/** Confirm a sign-up with the emailed verification code. */
export async function cognitoConfirm(email: string, code: string): Promise<void> {
  const cfg = authClientConfig();
  if (!cfg) throw new AuthError("Auth is not configured.", "NotConfigured");
  try {
    await idp(cfg.region).send(
      new ConfirmSignUpCommand({
        ClientId: cfg.clientId,
        Username: email,
        ConfirmationCode: code,
        ...(secretHash(cfg, email) ? { SecretHash: secretHash(cfg, email)! } : {}),
      }),
    );
  } catch (err) {
    throw toAuthError(err);
  }
}

/** Resend the confirmation code. */
export async function cognitoResend(email: string): Promise<void> {
  const cfg = authClientConfig();
  if (!cfg) throw new AuthError("Auth is not configured.", "NotConfigured");
  try {
    await idp(cfg.region).send(
      new ResendConfirmationCodeCommand({
        ClientId: cfg.clientId,
        Username: email,
        ...(secretHash(cfg, email) ? { SecretHash: secretHash(cfg, email)! } : {}),
      }),
    );
  } catch (err) {
    throw toAuthError(err);
  }
}
