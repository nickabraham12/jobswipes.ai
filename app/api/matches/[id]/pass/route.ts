import { one, exec } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";

/** Left swipe. Sets state = passed. No provider calls. */
export const POST = withUser(async (user, _req, ctx) => {
  const { id } = await ctx.params;
  const owned = await one(`select id from matches where id = $1 and user_id = $2`, [id, user.id]);
  if (!owned) return error(404, "not found");
  await exec(`update matches set state = 'passed' where id = $1 and state = 'ready'`, [id]);
  return json({ ok: true, state: "passed" });
});
