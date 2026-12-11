import { z } from "zod";
import { one, exec } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";

/** Card detail including the company panel data. */
export const GET = withUser(async (user, _req, ctx) => {
  const { id } = await ctx.params;
  const m = await one(
    `select m.*, j.title as job_title, j.company_name, j.company_website, j.job_url, j.posted_at, j.description, j.location as job_location,
            co.employees, co.revenue_range, co.last_funding, co.one_year_growth, co.news, co.scoops, co.org_chart
     from matches m
     join jobs j on j.id = m.job_id
     left join companies co on co.id = m.company_id
     where m.id = $1 and m.user_id = $2`,
    [id, user.id],
  );
  if (!m) return error(404, "not found");
  return json({ match: m });
});

const Patch = z.object({ draft_subject: z.string().optional(), draft_body: z.string().optional() });

/** Save an edited subject / body. */
export const PATCH = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  const owned = await one(`select id from matches where id = $1 and user_id = $2`, [id, user.id]);
  if (!owned) return error(404, "not found");
  const body = Patch.parse(await req.json());
  await exec(
    `update matches set draft_subject = coalesce($2, draft_subject), draft_body = coalesce($3, draft_body) where id = $1`,
    [id, body.draft_subject ?? null, body.draft_body ?? null],
  );
  return json({ ok: true });
});
