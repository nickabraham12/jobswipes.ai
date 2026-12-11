import { many } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";

const FILTERS: Record<string, string> = {
  all: "true",
  replied: "c.status in ('replied','interested','not_interested')",
  interested: "c.status = 'interested'",
  sent: "c.status = 'sent'",
};

/** Inbox list with filters: all / replied / interested / sent. */
export const GET = withUser(async (user, req) => {
  const url = new URL(req.url);
  const filter = url.searchParams.get("filter") ?? "all";
  // Object.hasOwn guards against prototype keys (e.g. ?filter=toString).
  const where = Object.hasOwn(FILTERS, filter) ? FILTERS[filter] : "true";

  const rows = await many(
    `select c.id, c.status, c.unread, c.last_message_at,
            m.contact_name, m.contact_title, m.draft_subject, m.contact_linkedin_url,
            j.company_name, j.title as job_title,
            lm.direction as last_direction, lm.body as last_body, lm.classification as last_classification
     from conversations c
     join matches m on m.id = c.match_id
     join jobs j on j.id = m.job_id
     left join lateral (
       select direction, body, classification from messages
       where match_id = c.match_id
       order by coalesce(received_at, sent_at) desc nulls last limit 1
     ) lm on true
     where c.user_id = $1 and ${where}
     order by c.unread desc, c.last_message_at desc nulls last`,
    [user.id],
  );
  return json({ conversations: rows });
});
