import { z } from "zod";
import { suggestReply } from "@/lib/ai/suggest";
import { many, one } from "@/lib/db/client";
import { json, error, withUser } from "@/lib/http";

const Body = z.object({ kind: z.enum(["times", "booking", "team"]) });

/** AI reply chip: returns a draft into the composer (never sends on its own). */
export const POST = withUser(async (user, req, ctx) => {
  const { id } = await ctx.params;
  const convo = await one<{ match_id: string }>(
    `select match_id from conversations where id = $1 and user_id = $2`,
    [id, user.id],
  );
  if (!convo) return error(404, "not found");
  const { kind } = Body.parse(await req.json());

  const thread = await many<{ direction: string; body: string }>(
    `select direction, body from messages where match_id = $1 order by coalesce(sent_at, received_at) asc`,
    [convo.match_id],
  );
  const draft = await suggestReply(user.id, kind, thread);
  return json({ draft });
});
