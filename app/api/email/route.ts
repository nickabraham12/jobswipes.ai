import { one, exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";
import { unipile } from "@/lib/providers/unipile";

/** Disconnect the inbox. Deletes it in Unipile and pauses sending. */
export const DELETE = withUser(async (user) => {
  const account = await one<{ unipile_account_id: string }>(
    `select unipile_account_id from email_accounts where user_id = $1`,
    [user.id],
  );
  if (account?.unipile_account_id) {
    await unipile().disconnect(user.id, account.unipile_account_id);
  }
  await exec(`update email_accounts set status = 'disconnected' where user_id = $1`, [user.id]);
  // Past conversations stay readable; queued sends are held while disconnected.
  return json({ ok: true });
});
