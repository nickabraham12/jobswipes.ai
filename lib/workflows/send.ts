import { one, exec } from "@/lib/db/client";
import { unipile } from "@/lib/providers/unipile";

function toHtml(body: string): string {
  // Preserve the writer's line breaks exactly (blank line => paragraph gap),
  // wrapped in a readable sans-serif block so Gmail/Outlook render it cleanly.
  const inner = escapeHtml(body.replace(/\r\n/g, "\n").replace(/\n{3,}/g, "\n\n"))
    .split("\n")
    .map((line) => (line.trim() === "" ? "<br>" : line))
    .join("<br>\n");
  return `<div style="font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;font-size:15px;line-height:1.5;color:#1a1a1a">${inner}</div>`;
}
function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/**
 * Backend workflow 3b: deliver one queued send through Unipile, then record the
 * outbound message + open the conversation. The pre-checks (ready, inbox
 * running, under daily limit, not-already-sent) run in the API before queueing.
 */
export async function runSend(matchId: string): Promise<{ sent: boolean; reason?: string }> {
  const match = await one<{
    id: string;
    user_id: string;
    contact_name: string;
    contact_email: string;
    draft_subject: string;
    draft_body: string;
    state: string;
  }>(`select id, user_id, contact_name, contact_email, draft_subject, draft_body, state from matches where id = $1`, [matchId]);
  if (!match) return { sent: false, reason: "match not found" };
  if (match.state === "sent") return { sent: true };

  const account = await one<{ unipile_account_id: string; status: string }>(
    `select unipile_account_id, status from email_accounts where user_id = $1 order by connected_at desc nulls last limit 1`,
    [match.user_id],
  );
  if (!account || account.status !== "running") {
    return { sent: false, reason: "inbox not connected" };
  }

  const profile = await one<{ attach_resume: boolean; resume_path: string | null }>(
    `select attach_resume, resume_path from profiles where user_id = $1`,
    [match.user_id],
  );

  try {
    const result = await unipile().sendEmail(match.user_id, {
      accountId: account.unipile_account_id,
      to: { name: match.contact_name, email: match.contact_email },
      subject: match.draft_subject,
      html: toHtml(match.draft_body),
      plainText: match.draft_body,
      attachResume: profile?.attach_resume ?? false,
      resumePath: profile?.resume_path ?? null,
    });

    await exec(
      `insert into messages (match_id, user_id, direction, unipile_email_id, thread_id, subject, body, sent_at)
       values ($1,$2,'out',$3,$4,$5,$6, now())`,
      [matchId, match.user_id, result.emailId, result.threadId, match.draft_subject, match.draft_body],
    );
    await exec(
      `insert into conversations (match_id, user_id, status, unread, last_message_at)
       values ($1,$2,'sent',false, now())
       on conflict (match_id) do update set status = 'sent', last_message_at = now()`,
      [matchId, match.user_id],
    );
    await exec(`update matches set state = 'sent' where id = $1`, [matchId]);
    return { sent: true };
  } catch (err) {
    await exec(`update matches set state = 'failed', fail_reason = $2 where id = $1`, [matchId, (err as Error).message]);
    return { sent: false, reason: (err as Error).message };
  }
}
