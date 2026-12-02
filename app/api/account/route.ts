import { DEV_USER_COOKIE, SESSION_COOKIE } from "@/lib/auth/cognito";
import { one, exec } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";
import { unipile } from "@/lib/providers/unipile";

/**
 * Delete the account: disconnect Unipile, then delete every user-owned row
 * (cascades). Shared companies cache rows stay (no personal data).
 */
export const DELETE = withUser(async (user) => {
  const account = await one<{ unipile_account_id: string | null }>(
    `select unipile_account_id from email_accounts where user_id = $1`,
    [user.id],
  );
  if (account?.unipile_account_id) {
    try {
      await unipile().disconnect(user.id, account.unipile_account_id);
    } catch {
      // best effort
    }
  }
  // Deleting the user cascades to profiles, email_accounts, campaigns, jobs,
  // matches, messages, conversations (all reference users on delete cascade).
  await exec(`delete from users where id = $1`, [user.id]);

  const res = json({ ok: true });
  res.cookies.delete(DEV_USER_COOKIE);
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
