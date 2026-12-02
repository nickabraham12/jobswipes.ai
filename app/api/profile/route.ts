import { z } from "zod";
import { getProfile } from "@/lib/auth/user";
import { exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";

/** Read the profile. */
export const GET = withUser(async (user) => {
  return json({ profile: await getProfile(user.id) });
});

const Patch = z.object({
  default_roles: z.array(z.string()).max(3).optional(),
  wins: z.array(z.string()).max(3).optional(),
  tone: z.string().optional(),
  linkedin_url: z.string().optional(),
  onboarding_step: z.enum(["email", "linkedin", "roles", "wins", "done"]).optional(),
});

/** Update roles, wins, tone; optionally advance onboarding. */
export const PATCH = withUser(async (user, req) => {
  const body = Patch.parse(await req.json());
  const sets: string[] = [];
  const params: unknown[] = [user.id];
  let i = 2;
  for (const [key, val] of Object.entries(body)) {
    if (val === undefined) continue;
    const column = key;
    sets.push(`${column} = $${i}`);
    params.push(Array.isArray(val) ? JSON.stringify(val) : val);
    i++;
  }
  if (sets.length) {
    await exec(`update profiles set ${sets.join(", ")}, updated_at = now() where user_id = $1`, params);
  }
  return json({ profile: await getProfile(user.id) });
});
