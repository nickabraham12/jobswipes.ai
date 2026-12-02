import { many, exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";

/**
 * Unseen real replies for the "They replied!" screen. Never fired for OOO or
 * bounce. Marks them celebrated so each only shows once.
 */
export const GET = withUser(async (user) => {
  const rows = await many<{ id: string; contact_name: string; company_name: string }>(
    `select c.id, m.contact_name, j.company_name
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
