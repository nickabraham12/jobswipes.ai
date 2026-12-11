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
      // v2 provider names are lowercase ("google"/"outlook"); "*:EMAILS" offers
      // Gmail + Outlook + IMAP. Uppercase values are rejected in v2.
      body.providers =
        opts.provider === "GOOGLE" ? "google" : opts.provider === "OUTLOOK" ? "outlook" : "*:EMAILS";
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
    const url = `${unipileBase()}/${encodeURIComponent(input.accountId)}/emails/send`;
    const hasAttachments = !!input.attachments && input.attachments.length > 0;

    const out = await withBackoff(async () => {
      let res: Response;
      if (hasAttachments) {
        // With files, Unipile v2 takes multipart/form-data (the JSON/base64 path
        // caps the whole body at 1 MiB). Let fetch set the multipart boundary -
        // do NOT set content-type manually here.
        const form = new FormData();
        form.append("to[0][email]", input.to.email);
        form.append("to[0][display_name]", input.to.name);
        form.append("subject", input.subject);
        form.append("html", input.html);
        form.append("plain_text", input.plainText);
        if (input.replyToProviderId) form.append("reply_to_provider_id", input.replyToProviderId);
        input.attachments!.forEach((a, i) => {
          form.append(`attachments[${i}]`, new Blob([new Uint8Array(a.content)], { type: a.contentType }), a.filename);
        });
        res = await fetch(url, { method: "POST", headers: { "X-API-KEY": unipileKey() }, body: form });
      } else {
        res = await fetch(url, {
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
      }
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

/**
 * Register the per-account Unipile v2 webhooks for a freshly connected account:
 * inbound mail (reply detection) and account-status changes. v2 webhooks are
 * scoped to one account and live under /{source}/webhooks, carrying our shared
 * secret as a custom header. Best-effort and no-op in mock mode; callers should
 * not fail the connect flow if this throws.
 */
export async function registerInboundWebhooks(accountId: string): Promise<void> {
  if (USE_MOCKS) return;
  const secret = process.env.UNIPILE_WEBHOOK_SECRET;
  const requestUrl = `${appBaseUrl()}/api/webhooks/unipile`;
  const extraHeaders = secret ? [{ key: UNIPILE_WEBHOOK_SECRET_HEADER, value: secret }] : [];
  const sources: Array<{ path: string; events: string[] }> = [
    { path: "email/webhooks", events: ["mail_received"] },
    {
      path: "account_status/webhooks",
      events: ["creation_success", "reconnected", "sync_success", "error", "credentials", "stopped", "permissions", "deleted"],
    },
  ];
  for (const s of sources) {
    try {
      const res = await fetch(`${unipileBase()}/${s.path}`, {
        method: "POST",
        headers: { "X-API-KEY": unipileKey(), "content-type": "application/json" },
        body: JSON.stringify({
          account_id: accountId,
          request_url: requestUrl,
          name: "jobswipe",
          format: "json",
          events: s.events,
          headers: extraHeaders,
        }),
      });
      if (!res.ok) console.error(`unipile webhook ${s.path} ${res.status}: ${await res.text()}`);
    } catch (e) {
      console.error(`unipile webhook ${s.path} failed`, e);
    }
  }
}

export function unipile(): Unipile {
  return USE_MOCKS ? new MockUnipile() : new RealUnipile();
}

/**
 * Verify a Unipile webhook. v2 webhooks are not HMAC-signed; instead we attach
 * a shared-secret header when registering the webhook and compare it here with
 * a constant-time check. In mock mode (no secret), verification is skipped.
 */
export function verifyUnipileSecret(provided: string | null): boolean {
  const secret = process.env.UNIPILE_WEBHOOK_SECRET;
  if (USE_MOCKS) return true;
  // Fail closed in real mode: a missing secret is a misconfiguration, not a
  // reason to accept unauthenticated webhooks (forged replies / disconnects).
  if (!secret) {
    console.error("UNIPILE_WEBHOOK_SECRET is not set - rejecting webhook (fail closed)");
    return false;
  }
  if (!provided) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(secret));
  } catch {
    return false;
  }
}

/** Header Unipile sends back carrying the shared secret we registered. */
export const UNIPILE_WEBHOOK_SECRET_HEADER = "x-webhook-secret";

/** Map a v2 Unipile webhook event to our internal event vocabulary. */
function mapUnipileEvent(raw: any): InboundEmail["type"] {
  const ev = raw.event ?? raw.type ?? raw.status ?? raw.account_status;
  switch (ev) {
    // Email source (events: mail_sent | mail_received | mail_moved).
    case "mail_received":
    case "mail_sent":
    case "mail_moved":
      return "email.new";
    // Account status source.
    case "creation_success":
    case "reconnected":
    case "sync_success":
    case "ok":
      return "account.status.running";
    case "creation_fail":
    case "error":
    case "credentials":
    case "permissions":
    case "stopped":
      return "account.status.disconnected";
    case "deleted":
      return "account.remove";
    default:
      // Already-internal vocabulary (mock / tests) passes through.
      return ev;
  }
}

/**
 * Normalize a raw Unipile v2 webhook body into our InboundEmail shape. Handles
 * the email source (from_attendee / body_plain / folders) and account_status
 * source, and tolerates the older/mock field names.
 */
export function parseUnipileWebhook(raw: any): InboundEmail {
  const from = raw.from_attendee ?? raw.from;
  const folders = raw.folders ?? (raw.folder ? [raw.folder] : undefined);
  const folder = Array.isArray(folders) ? folders[0] : folders;
  const role = (raw.role ?? "").toString().toLowerCase();
  return {
    eventId: String(raw.email_id ?? raw.id ?? raw.event_id ?? raw.tracking_id ?? crypto.randomUUID()),
    type: mapUnipileEvent(raw),
    accountId: raw.account_id,
    emailId: raw.email_id ?? raw.id,
    threadId: raw.thread_id ?? raw.threadId,
    fromEmail: from?.identifier ?? from?.email ?? raw.from_email,
    fromName: from?.display_name ?? raw.from_name,
    subject: raw.subject,
    body: raw.body_plain ?? raw.body ?? raw.text,
    headers: raw.headers,
    folder,
    // mail_sent / role "sender" means we sent it; reply detection skips those.
    sentByUser: raw.is_sender ?? (raw.event === "mail_sent" || role === "sender"),
  };
}
