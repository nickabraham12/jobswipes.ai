import crypto from "node:crypto";
import { z } from "zod";
import { exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";
import { unipile } from "@/lib/providers/unipile";

const Body = z.object({ provider: z.enum(["GOOGLE", "OUTLOOK", "BOTH"]).optional() });

/**
 * Create a Unipile hosted-auth link (new connect or reconnect via ?reconnect=1).
 * A short-lived state row ties the link back to this user.
 */
export const POST = withUser(async (user, req) => {
  const url = new URL(req.url);
  const reconnect = url.searchParams.get("reconnect") === "1";
  const body = Body.parse(await req.json().catch(() => ({})));

  const state = crypto.randomUUID();
  await exec(
    `insert into oauth_states (state, user_id, reconnect, expires_at)
     values ($1,$2,$3, now() + interval '10 minutes')`,
    [state, user.id, reconnect],
  );

  const link = await unipile().createAuthLink(user.id, {
    provider: body.provider ?? "BOTH",
    reconnect,
    state,
  });
  return json({ url: link.url });
});
