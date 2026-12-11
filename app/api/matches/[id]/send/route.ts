import { z } from "zod";
import { tx } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";
import { dispatchSend } from "@/lib/jobs/dispatch";
import { sentToday } from "@/lib/sending/window";

const Body = z.object({ subject: z.string().optional(), body: z.string().optional() });

type Outcome = { ok: true } | { ok: false; status: number; msg: string };

/**
 * Right swipe. Checks the card is ready, the inbox is running, the user is under
 * today's limit, and this contact has never been sent to by this user. Then
 * marks the card queued and enqueues the send - it leaves the deck immediately.
 * There is no undo.
 *
 * All checks + the ready->queued transition run in one transaction behind a
 * per-user advisory lock, so concurrent right-swipes can't bypass the daily cap
 * or double-queue the same card / contact.
 */
export const POST = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  const body = Body.parse(await req.json().catch(() => ({})));

  const outcome = await tx<Outcome>(async (c) => {
    // Serialize this user's concurrent sends.
    await c.query(`select pg_advisory_xact_lock(hashtext($1))`, [user.id]);

    const match = (
      await c.query<{ id: string; contact_email: string; state: string }>(
        `select id, contact_email, state from matches where id = $1 and user_id = $2`,
        [id, user.id],
      )
    ).rows[0];
    if (!match) return { ok: false, status: 404, msg: "not found" };
    if (match.state !== "ready") return { ok: false, status: 409, msg: "card is not ready" };

    const account = (
      await c.query<{ status: string }>(
        `select status from email_accounts where user_id = $1 order by connected_at desc nulls last limit 1`,
        [user.id],
      )
    ).rows[0];
    if (!account || account.status !== "running") return { ok: false, status: 409, msg: "inbox not connected" };

    const profile = (
      await c.query<{ daily_send_limit: number }>(`select daily_send_limit from profiles where user_id = $1`, [user.id])
    ).rows[0];
    const used = await sentToday(user.id);
    if (used >= (profile?.daily_send_limit ?? 25)) return { ok: false, status: 429, msg: "daily send limit reached" };

    // One send per contact email per user, across all campaigns.
    const dup = (
      await c.query(
        `select 1 from matches where user_id = $1 and lower(contact_email) = lower($2) and state in ('queued','sent') and id <> $3`,
        [user.id, match.contact_email, id],
      )
    ).rows[0];
    if (dup) return { ok: false, status: 409, msg: "already sent to this contact" };

    // Atomic claim: only one concurrent request can flip ready -> queued.
    const claimed = (
      await c.query(
        `update matches set draft_subject = coalesce($2, draft_subject), draft_body = coalesce($3, draft_body), state = 'queued'
         where id = $1 and user_id = $4 and state = 'ready' returning id`,
        [id, body.subject ?? null, body.body ?? null, user.id],
      )
    ).rows[0];
    if (!claimed) return { ok: false, status: 409, msg: "card is not ready" };

    return { ok: true };
  });

  if (!outcome.ok) return error(outcome.status, outcome.msg);

  // Enqueue only after the transaction commits, so the worker never races the
  // state change.
  await dispatchSend(id);
  return json({ ok: true, state: "queued" });
});
