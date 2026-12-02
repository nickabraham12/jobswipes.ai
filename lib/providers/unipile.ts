import crypto from "node:crypto";
import { USE_MOCKS, appBaseUrl } from "@/lib/env";
import { HttpError, hashString, withBackoff } from "@/lib/providers/backoff";
import { logProviderCall } from "@/lib/providers/log";
import type { InboundEmail, UnipileAuthLink, UnipileSendInput, UnipileSendResult } from "@/lib/providers/types";

export interface Unipile {
  createAuthLink(userId: string, opts: { provider?: "GOOGLE" | "OUTLOOK" | "BOTH"; reconnect?: boolean; accountId?: string; state: string }): Promise<UnipileAuthLink>;
  sendEmail(userId: string, input: UnipileSendInput): Promise<UnipileSendResult>;
  disconnect(userId: string, accountId: string): Promise<void>;
}

class MockUnipile implements Unipile {
  async createAuthLink(userId: string, opts: { reconnect?: boolean; state: string }): Promise<UnipileAuthLink> {
    await logProviderCall({ userId, provider: "unipile", endpoint: "auth/link" });
    // Mock: a local page that pretends to be the provider consent screen and
    // bounces straight back to our callback with a fake account id.
    const accountId = `mock-acct-${hashString(userId + opts.state) % 100000}`;
    const url = `${appBaseUrl()}/onboarding/email/mock-consent?state=${encodeURIComponent(opts.state)}&account_id=${accountId}`;
    return { url, state: opts.state };
  }

  async sendEmail(userId: string, input: UnipileSendInput): Promise<UnipileSendResult> {
    await logProviderCall({ userId, provider: "unipile", endpoint: "emails/send" });
    const emailId = `mock-out-${hashString(input.to.email + input.subject + Date.now())}`;
    const threadId = input.replyToProviderId ? `thread-${input.replyToProviderId}` : `thread-${emailId}`;
    return { emailId, threadId };
  }

  async disconnect(userId: string, _accountId: string): Promise<void> {
    await logProviderCall({ userId, provider: "unipile", endpoint: "accounts/delete" });
  }
}

/** Base URL of the Unipile API (v2). e.g. https://api.unipile.com/v2 */
function unipileBase(): string {
  const dsn = process.env.UNIPILE_DSN;
  if (!dsn) throw new Error("UNIPILE_DSN not set.");
  return dsn.replace(/\/$/, "");
}

function unipileKey(): string {
  const key = process.env.UNIPILE_API_KEY;
  if (!key) throw new Error("UNIPILE_API_KEY not set.");
  return key;
}

class RealUnipile implements Unipile {
  async createAuthLink(
    userId: string,
    opts: { provider?: "GOOGLE" | "OUTLOOK" | "BOTH"; reconnect?: boolean; accountId?: string; state: string },
  ): Promise<UnipileAuthLink> {
    // Unipile hosts the provider OAuth, then redirects to redirect_uri with
    // ?account_id&provider&state (or ?error_title on failure). v2 requires the
    // redirect_uri to be https (http only for localhost).
    const body: Record<string, unknown> = {
      expires_on: new Date(Date.now() + 10 * 60_000).toISOString().replace(/(\.\d{3})\d*Z$/, "$1Z"),
      redirect_uri: `${appBaseUrl()}/api/email/callback`,
      state: opts.state,
    };
    if (opts.reconnect && opts.accountId) {
      body.account_id = opts.accountId;
    } else {
      body.providers =
        opts.provider === "GOOGLE" || opts.provider === "OUTLOOK" ? [opts.provider] : "*:EMAILS";
    }

    const out = await withBackoff(async () => {
      const res = await fetch(`${unipileBase()}/auth/link`, {
        method: "POST",
        headers: { "X-API-KEY": unipileKey(), "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new HttpError(res.status, `unipile link ${res.status}: ${await res.text()}`);
      return (await res.json()) as { link: string };
    });
    await logProviderCall({ userId, provider: "unipile", endpoint: "auth/link" });
    return { url: out.link, state: opts.state };
  }

  async sendEmail(userId: string, input: UnipileSendInput): Promise<UnipileSendResult> {
    const out = await withBackoff(async () => {
      const res = await fetch(`${unipileBase()}/${encodeURIComponent(input.accountId)}/emails/send`, {
        method: "POST",
        headers: { "X-API-KEY": unipileKey(), "content-type": "application/json" },
        body: JSON.stringify({
          to: [{ email: input.to.email, display_name: input.to.name }],
          subject: input.subject,
          html: input.html,
          plain_text: input.plainText,
          ...(input.replyToProviderId ? { reply_to_provider_id: input.replyToProviderId } : {}),
        }),
      });
      if (!res.ok) throw new HttpError(res.status, `unipile send ${res.status}: ${await res.text()}`);
      return (await res.json()) as { id?: string; message_id?: string };
    });
    await logProviderCall({ userId, provider: "unipile", endpoint: "emails/send" });
    const id = out.id || out.message_id || "";
    return { emailId: id, threadId: out.message_id || id };
  }

  async disconnect(userId: string, accountId: string): Promise<void> {
    await withBackoff(async () => {
      const res = await fetch(`${unipileBase()}/accounts/${encodeURIComponent(accountId)}`, {
        method: "DELETE",
        headers: { "X-API-KEY": unipileKey() },
      });
      if (!res.ok && res.status !== 404) throw new HttpError(res.status, `unipile delete ${res.status}`);
      return true;
    });
    await logProviderCall({ userId, provider: "unipile", endpoint: "accounts/delete" });
  }
}

/**
 * Fetch a connected account (v2). Returns the email (stored in `name` for mail
 * accounts) and provider. Real mode only; returns null in mock mode or on error.
 */
export async function getUnipileAccount(
  accountId: string,
): Promise<{ email: string | null; provider: string | null } | null> {
  if (USE_MOCKS) return null;
  try {
    const res = await fetch(`${unipileBase()}/accounts/${encodeURIComponent(accountId)}`, {
      headers: { "X-API-KEY": unipileKey(), accept: "application/json" },
    });
    if (!res.ok) return null;
    const acc = (await res.json()) as { name?: string; provider?: string };
    return { email: acc.name ?? null, provider: acc.provider ?? null };
  } catch {
    return null;
  }
}

export function unipile(): Unipile {
  return USE_MOCKS ? new MockUnipile() : new RealUnipile();
}

/**
 * Verify the unipile-signature header: HMAC SHA-256 of `timestamp.rawBody` with
 * the endpoint secret. Returns false on any mismatch. In mock mode (no secret),
 * verification is skipped.
 */
export function verifyUnipileSignature(rawBody: string, signature: string | null, timestamp: string | null): boolean {
  const secret = process.env.UNIPILE_WEBHOOK_SECRET;
  if (USE_MOCKS || !secret) return true;
  if (!signature || !timestamp) return false;
  const mac = crypto.createHmac("sha256", secret).update(`${timestamp}.${rawBody}`).digest("hex");
  try {
    return crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(signature));
  } catch {
    return false;
  }
}

/** Normalize a raw Unipile webhook body into our InboundEmail shape. */
export function parseUnipileWebhook(raw: any): InboundEmail {
  const type = raw.event ?? raw.type;
  return {
    eventId: String(raw.id ?? raw.event_id ?? raw.email_id ?? crypto.randomUUID()),
    type,
    accountId: raw.account_id,
    emailId: raw.email_id ?? raw.id,
    threadId: raw.thread_id,
    fromEmail: raw.from?.identifier ?? raw.from_email,
    fromName: raw.from?.display_name ?? raw.from_name,
    subject: raw.subject,
    body: raw.body ?? raw.text,
    headers: raw.headers,
    folder: raw.folder,
    sentByUser: raw.is_sender ?? false,
  };
}
