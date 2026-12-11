import { classifyReply } from "@/lib/ai/classify";
import { one, exec } from "@/lib/db/client";
import type { InboundEmail } from "@/lib/providers/types";

/**
 * Backend workflow 3c: process one Unipile webhook event. Idempotent on the
 * event / email id. Returns quickly; the route returns 2xx then calls this.
 */
export async function processInbound(event: InboundEmail): Promise<void> {
  // Idempotency: record the event id; skip if already seen.
  const seen = await one(`select id from webhook_events where id = $1`, [event.eventId]);
  if (seen) return;
  await exec(`insert into webhook_events (id, provider) values ($1,'unipile') on conflict do nothing`, [event.eventId]);

  switch (event.type) {
    case "account.status.disconnected":
      await exec(`update email_accounts set status = 'disconnected' where unipile_account_id = $1`, [event.accountId]);
      return;
    case "account.status.running":
      await exec(`update email_accounts set status = 'running' where unipile_account_id = $1`, [event.accountId]);
      return;
    case "account.remove":
      await exec(`update email_accounts set status = 'disconnected' where unipile_account_id = $1`, [event.accountId]);
      return;
    case "email.new.bounce": {
      if (event.fromEmail) {
        await exec(`insert into bad_emails (email, reason) values ($1,'bounce') on conflict do nothing`, [event.fromEmail.toLowerCase()]);
      }
      const convo = await findConversation(event);
      if (convo) {
        await exec(`update conversations set status = 'bounced', last_message_at = now() where id = $1`, [convo.id]);
      }
      return;
    }
    case "email.new": {
      // Ignore mail not in the inbox folder or sent by the user.
      if (event.sentByUser) return;
      if (event.folder && event.folder.toLowerCase() !== "inbox") return;

      const convo = await findConversation(event);
      if (!convo) return; // Unmatched mail is ignored (we never read unrelated mail).

      // Idempotency on the email id too.
      if (event.emailId) {
        const dup = await one(`select id from messages where unipile_email_id = $1`, [event.emailId]);
        if (dup) return;
      }

      const classification = await classifyReply(convo.user_id, {
        subject: event.subject,
        body: event.body,
        headers: event.headers,
      });

      await exec(
        `insert into messages (match_id, user_id, direction, unipile_email_id, thread_id, subject, body, received_at, classification)
         values ($1,$2,'in',$3,$4,$5,$6, now(),$7)`,
        [convo.match_id, convo.user_id, event.emailId ?? null, event.threadId ?? null, event.subject ?? null, event.body ?? null, classification],
      );

      if (classification === "out_of_office") {
        await exec(`update conversations set status = 'out_of_office', last_message_at = now() where id = $1`, [convo.id]);
      } else if (classification === "reply") {
        // Real reply: unread, drives "They replied!" and the notification.
        await exec(
          `update conversations set status = 'replied', unread = true, celebrated = false, last_message_at = now() where id = $1`,
          [convo.id],
        );
      }
      // auto_other: recorded but not surfaced as a reply.
      return;
    }
  }
}

async function findConversation(
  event: InboundEmail,
): Promise<{ id: string; match_id: string; user_id: string } | null> {
  // Resolve which user owns the inbox this event arrived on, and scope every
  // lookup to them. Without this, a thread/contact match could cross tenants
  // and drop one user's private inbound mail into another user's inbox.
  const owner = await one<{ user_id: string }>(
    `select user_id from email_accounts where unipile_account_id = $1`,
    [event.accountId],
  );
  if (!owner) return null;
  const userId = owner.user_id;

  // Match by thread id first (scoped to the receiving user).
  if (event.threadId) {
    const byThread = await one<{ id: string; match_id: string; user_id: string }>(
      `select c.id, c.match_id, c.user_id from conversations c
       join messages m on m.match_id = c.match_id
       where m.thread_id = $1 and c.user_id = $2 limit 1`,
      [event.threadId, userId],
    );
    if (byThread) return byThread;
  }
  // Then by sender email against this user's sent contacts.
  if (event.fromEmail) {
    const byContact = await one<{ id: string; match_id: string; user_id: string }>(
      `select c.id, c.match_id, c.user_id from conversations c
       join matches mt on mt.id = c.match_id
       where lower(mt.contact_email) = lower($1) and c.user_id = $2 order by c.last_message_at desc limit 1`,
      [event.fromEmail, userId],
    );
    if (byContact) return byContact;
  }
  return null;
}
