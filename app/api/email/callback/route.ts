import { NextResponse } from "next/server";
import { one, exec } from "@/lib/db/client";
import { appBaseUrl } from "@/lib/env";
import { getUnipileAccount, registerInboundWebhooks } from "@/lib/providers/unipile";

/**
 * Unipile redirect target. Verifies the state, saves the connected account, and
 * advances onboarding. Public route (no session) - security is the state token.
 * v2 appends ?account_id&provider&state on success, or ?error_title on failure.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const state = url.searchParams.get("state");
  const accountId = url.searchParams.get("account_id");
  const errorType =
    url.searchParams.get("error_title") ||
    url.searchParams.get("error_type") ||
    url.searchParams.get("error");
  let provider = (url.searchParams.get("provider") ?? "GOOGLE").toUpperCase();
  let emailAddr = url.searchParams.get("email");

  const base = appBaseUrl();

  if (errorType || !state || !accountId) {
    return NextResponse.redirect(`${base}/onboarding/email?error=1`);
  }

  // v2 doesn't pass the email in the redirect; fetch it from the account.
  const acct = await getUnipileAccount(accountId);
  if (acct?.email) emailAddr = acct.email;
  if (acct?.provider) provider = acct.provider.toUpperCase();

  const row = await one<{ user_id: string; reconnect: boolean; expires_at: string }>(
    `select user_id, reconnect, expires_at from oauth_states where state = $1`,
    [state],
  );
  if (!row || new Date(row.expires_at) < new Date()) {
    return NextResponse.redirect(`${base}/onboarding/email?error=expired`);
  }
  await exec(`delete from oauth_states where state = $1`, [state]);

  if (row.reconnect) {
    await exec(
      `update email_accounts set unipile_account_id = $2, status = 'running', connected_at = now() where user_id = $1`,
      [row.user_id, accountId],
    );
    await registerInboundWebhooks(accountId).catch(() => {});
    return NextResponse.redirect(`${base}/settings?connected=1`);
  }

  // New connect: upsert the single active inbox for v1.
  await exec(`delete from email_accounts where user_id = $1`, [row.user_id]);
  await exec(
    `insert into email_accounts (user_id, unipile_account_id, provider, email, status, connected_at)
     values ($1,$2,$3,$4,'running', now())`,
    [row.user_id, accountId, provider, emailAddr ?? `${provider.toLowerCase()}@example.com`],
  );
  await exec(`update profiles set onboarding_step = 'linkedin' where user_id = $1 and onboarding_step = 'email'`, [row.user_id]);
  await registerInboundWebhooks(accountId).catch(() => {});

  return NextResponse.redirect(`${base}/onboarding/linkedin`);
}
