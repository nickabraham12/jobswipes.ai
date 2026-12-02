import { z } from "zod";
import { one, exec } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";
import { dispatchSend } from "@/lib/jobs/dispatch";
import { sentToday } from "@/lib/sending/window";

const Body = z.object({ subject: z.string().optional(), body: z.string().optional() });

/**
 * Right swipe. Checks the card is ready, the inbox is running, the user is under
 * today's limit, and this contact has never been sent to by this user. Then
 * marks the card queued and enqueues the send - it leaves the deck immediately.
 * There is no undo.
 */
export const POST = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  const match = await one<{ id: string; contact_email: string; state: string }>(
    `select id, contact_email, state from matches where id = $1 and user_id = $2`,
    [id, user.id],
  );
  if (!match) return error(404, "not found");
  if (match.state !== "ready") return error(409, "card is not ready");

  const account = await one<{ status: string }>(
    `select status from email_accounts where user_id = $1 order by connected_at desc nulls last limit 1`,
    [user.id],
  );
  if (!account || account.status !== "running") return error(409, "inbox not connected");

  const profile = await one<{ daily_send_limit: number }>(
    `select daily_send_limit from profiles where user_id = $1`,
    [user.id],
  );
  const used = await sentToday(user.id);
  if (used >= (profile?.daily_send_limit ?? 25)) return error(429, "daily send limit reached");

  // One send per contact email per user, across all campaigns.
  const dup = await one(
    `select 1 from matches where user_id = $1 and lower(contact_email) = lower($2) and state in ('queued','sent') and id <> $3`,
    [user.id, match.contact_email, id],
  );
  if (dup) return error(409, "already sent to this contact");

  const body = Body.parse(await req.json().catch(() => ({})));
  await exec(
    `update matches set draft_subject = coalesce($2, draft_subject), draft_body = coalesce($3, draft_body), state = 'queued' where id = $1`,
    [id, body.subject ?? null, body.body ?? null],
  );

  await dispatchSend(id);
  return json({ ok: true, state: "queued" });
});
