import { z } from "zod";
import { one, exec } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";
import { unipile } from "@/lib/providers/unipile";
import { emailBodyToHtml } from "@/lib/sending/format";

const Body = z.object({ body: z.string().min(1) });

/**
 * Send a reply in the same thread (reply_to_provider_id set to the contact's
 * last inbound email id, so it stays threaded).
 */
export const POST = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  const convo = await one<{ match_id: string; contact_name: string; contact_email: string }>(
    `select c.match_id, m.contact_name, m.contact_email
     from conversations c join matches m on m.id = c.match_id
     where c.id = $1 and c.user_id = $2`,
    [id, user.id],
  );
  if (!convo) return error(404, "not found");

  const { body } = Body.parse(await req.json());

  const account = await one<{ unipile_account_id: string; status: string }>(
    `select unipile_account_id, status from email_accounts where user_id = $1 order by connected_at desc nulls last limit 1`,
    [user.id],
  );
  if (!account || account.status !== "running") return error(409, "inbox not connected");

  const lastInbound = await one<{ unipile_email_id: string | null; thread_id: string | null; subject: string | null }>(
    `select unipile_email_id, thread_id, subject from messages where match_id = $1 and direction = 'in' order by received_at desc limit 1`,
    [convo.match_id],
  );

  const result = await unipile().sendEmail(user.id, {
    accountId: account.unipile_account_id,
    to: { name: convo.contact_name, email: convo.contact_email },
    subject: `re: ${lastInbound?.subject ?? ""}`.trim(),
    html: emailBodyToHtml(body),
    plainText: body,
    replyToProviderId: lastInbound?.unipile_email_id ?? undefined,
  });

  await exec(
    `insert into messages (match_id, user_id, direction, unipile_email_id, thread_id, subject, body, sent_at)
     values ($1,$2,'out',$3,$4,$5,$6, now())`,
    [convo.match_id, user.id, result.emailId, result.threadId ?? lastInbound?.thread_id, `re: ${lastInbound?.subject ?? ""}`.trim(), body],
  );
  await exec(`update conversations set unread = false, last_message_at = now() where id = $1`, [id]);
  return json({ ok: true });
});
