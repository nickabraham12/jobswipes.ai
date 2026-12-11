import { many, exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";

/**
 * Unseen real replies for the "They replied!" screen. Never fired for OOO or
 * bounce. Marks them celebrated so each only shows once.
 */
export const GET = withUser(async (user) => {
  const rows = await many<{ id: string; contact_name: string; contact_title: string; company_name: string; job_title: string; snippet: string | null }>(
    `select c.id, m.contact_name, m.contact_title, j.company_name, j.title as job_title,
            (select body from messages where match_id = c.match_id and direction = 'in' and classification = 'reply'
             order by received_at desc nulls last limit 1) as snippet
     from conversations c join matches m on m.id = c.match_id join jobs j on j.id = m.job_id
     where c.user_id = $1 and c.status = 'replied' and c.celebrated = false
     order by c.last_message_at desc`,
    [user.id],
  );
  if (rows.length) {
    await exec(`update conversations set celebrated = true where user_id = $1 and status = 'replied' and celebrated = false`, [user.id]);
  }
  return json({ celebrations: rows });
});
