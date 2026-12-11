import { z } from "zod";
import { one, exec } from "@/lib/db/client";
import { campaignStats } from "@/lib/campaigns/stats";
import { json, error, withUser } from "@/lib/http";

async function owned(userId: string, id: string) {
  return one<{ id: string }>(`select id from campaigns where id = $1 and user_id = $2`, [id, userId]);
}

export const GET = withUser(async (user, _req, ctx) => {
  const { id } = await ctx.params;
  const c = await one(`select * from campaigns where id = $1 and user_id = $2`, [id, user.id]);
  if (!c) return error(404, "not found");
  return json({ campaign: c, stats: await campaignStats(id) });
});

const Patch = z.object({
  role: z.string().optional(),
  location: z.string().optional(),
  industry: z.string().optional(),
  posted_window: z.enum(["24h", "7d", "30d"]).optional(),
  company_sizes: z.array(z.string()).optional(),
  require_recent_funding: z.boolean().optional(),
  require_headcount_growth: z.boolean().optional(),
  status: z.enum(["active", "paused"]).optional(),
});

/** Edit filters, or pause / resume. */
export const PATCH = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  if (!(await owned(user.id, id))) return error(404, "not found");
  const body = Patch.parse(await req.json());
  const sets: string[] = [];
  const params: unknown[] = [id];
  let i = 2;
  for (const [key, val] of Object.entries(body)) {
    if (val === undefined) continue;
    sets.push(`${key} = $${i}`);
    params.push(Array.isArray(val) ? JSON.stringify(val) : val);
    i++;
  }
  if (sets.length) await exec(`update campaigns set ${sets.join(", ")} where id = $1`, params);
  const c = await one(`select * from campaigns where id = $1`, [id]);
  return json({ campaign: c });
});
