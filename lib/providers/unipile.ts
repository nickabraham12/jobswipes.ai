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

class RealUnipile implements Unipile {
  private dsn() {
    const dsn = process.env.UNIPILE_DSN;
    if (!dsn) throw new Error("UNIPILE_DSN not set.");
    return dsn.replace(/\/$/, "");
  }
  private key() {
    const key = process.env.UNIPILE_API_KEY;
    if (!key) throw new Error("UNIPILE_API_KEY not set.");
    return key;
  }

  async createAuthLink(userId: string, opts: { provider?: "GOOGLE" | "OUTLOOK" | "BOTH"; reconnect?: boolean; accountId?: string; state: string }): Promise<UnipileAuthLink> {
    const providers = opts.provider === "BOTH" ? "*:EMAILS" : opts.provider ?? "*:EMAILS";
    const body: Record<string, unknown> = {
      type: opts.reconnect ? "reconnect" : "create",
      expiresOn: new Date(Date.now() + 10 * 60_000).toISOString(),
      api_url: this.dsn(),
      success_redirect_url: `${appBaseUrl()}/api/email/callback?state=${encodeURIComponent(opts.state)}`,
      failure_redirect_url: `${appBaseUrl()}/onboarding/email?error=1`,
      notify_url: `${appBaseUrl()}/api/webhooks/unipile`,
      name: opts.state,
    };
    if (opts.accountId) body.reconnect_account = opts.accountId;
    else body.providers = providers;

    const out = await withBackoff(async () => {
      const res = await fetch(`${this.dsn()}/api/v1/hosted/accounts/link`, {
        method: "POST",
        headers: { "X-API-KEY": this.key(), "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new HttpError(res.status, `unipile link ${res.status}`);
      return (await res.json()) as { url: string };
    });
    await logProviderCall({ userId, provider: "unipile", endpoint: "auth/link" });
    return { url: out.url, state: opts.state };
  }

  async sendEmail(userId: string, input: UnipileSendInput): Promise<UnipileSendResult> {
    const out = await withBackoff(async () => {
      const res = await fetch(`${this.dsn()}/api/v1/emails`, {
        method: "POST",
        headers: { "X-API-KEY": this.key(), "content-type": "application/json" },
        body: JSON.stringify({
          account_id: input.accountId,
          to: [{ display_name: input.to.name, identifier: input.to.email }],
          subject: input.subject,
          body: input.html,
          reply_to: input.replyToProviderId,
        }),
      });
      if (!res.ok) throw new HttpError(res.status, `unipile send ${res.status}`);
      return (await res.json()) as { id: string; thread_id: string };
    });
    await logProviderCall({ userId, provider: "unipile", endpoint: "emails/send" });
    return { emailId: out.id, threadId: out.thread_id };
  }

  async disconnect(userId: string, accountId: string): Promise<void> {
    await withBackoff(async () => {
      const res = await fetch(`${this.dsn()}/api/v1/accounts/${accountId}`, {
        method: "DELETE",
        headers: { "X-API-KEY": this.key() },
      });
      if (!res.ok && res.status !== 404) throw new HttpError(res.status, `unipile delete ${res.status}`);
      return true;
    });
    await logProviderCall({ userId, provider: "unipile", endpoint: "accounts/delete" });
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
