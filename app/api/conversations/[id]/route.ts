import { z } from "zod";
import { many, one, exec } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";

/** Full thread + conversation + contact/company context. */
export const GET = withUser(async (user, _req, ctx) => {
  const { id } = await ctx.params;
  const convo = await one<any>(
    `select c.*, m.contact_name, m.contact_title, m.contact_email, m.contact_linkedin_url, j.company_name, j.title as job_title
     from conversations c join matches m on m.id = c.match_id join jobs j on j.id = m.job_id
     where c.id = $1 and c.user_id = $2`,
    [id, user.id],
  );
  if (!convo) return error(404, "not found");

  const messages = await many(
    `select id, direction, subject, body, sent_at, received_at, classification
     from messages m where m.match_id = $1 order by coalesce(sent_at, received_at) asc`,
    [convo.match_id],
  );
  return json({ conversation: convo, messages });
});

const Patch = z.object({
  status: z.enum(["interested", "not_interested"]).optional(),
  unread: z.boolean().optional(),
});

/** Mark interested / not interested, or mark read. */
export const PATCH = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  const owned = await one(`select id from conversations where id = $1 and user_id = $2`, [id, user.id]);
  if (!owned) return error(404, "not found");
  const body = Patch.parse(await req.json());
  if (body.status) await exec(`update conversations set status = $2 where id = $1`, [id, body.status]);
  if (body.unread !== undefined) await exec(`update conversations set unread = $2 where id = $1`, [id, body.unread]);
  return json({ ok: true });
});
