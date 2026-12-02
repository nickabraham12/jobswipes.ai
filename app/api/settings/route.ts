import { z } from "zod";
import { getProfile } from "@/lib/auth/user";
import { exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";

export const GET = withUser(async (user) => json({ profile: await getProfile(user.id) }));

const Patch = z.object({
  daily_send_limit: z.number().int().min(5).max(50).optional(),
  sending_hours: z
    .object({
      days: z.array(z.number().int().min(0).max(6)),
      start: z.string(),
      end: z.string(),
      tz: z.string(),
    })
    .optional(),
  attach_resume: z.boolean().optional(),
  notify_on_reply: z.boolean().optional(),
  weekly_digest: z.boolean().optional(),
});

/** Sending limit (5-50), sending hours, and the three toggles. */
export const PATCH = withUser(async (user, req) => {
  const body = Patch.parse(await req.json());
  const sets: string[] = [];
  const params: unknown[] = [user.id];
  let i = 2;
  for (const [key, val] of Object.entries(body)) {
    if (val === undefined) continue;
    sets.push(`${key} = $${i}`);
    params.push(typeof val === "object" ? JSON.stringify(val) : val);
    i++;
  }
  if (sets.length) {
    await exec(`update profiles set ${sets.join(", ")}, updated_at = now() where user_id = $1`, params);
  }
  return json({ profile: await getProfile(user.id) });
});
