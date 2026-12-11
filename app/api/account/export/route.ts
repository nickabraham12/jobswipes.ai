import { many } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";

/**
 * Start a data export. In the shell build this returns the JSON payload
 * directly (profile, campaigns, matches, messages). In production this enqueues
 * a background job that builds a zip and emails a 24h signed link.
 */
export const POST = withUser(async (user) => {
  const [profile, campaigns, matches, messages] = await Promise.all([
    many(`select * from profiles where user_id = $1`, [user.id]),
    many(`select * from campaigns where user_id = $1`, [user.id]),
    many(`select * from matches where user_id = $1`, [user.id]),
    many(`select * from messages where user_id = $1`, [user.id]),
  ]);
  return json({ user, profile: profile[0] ?? null, campaigns, matches, messages });
});
