import { cognitoAdminDeleteUser, DEV_USER_COOKIE, SESSION_COOKIE } from "@/lib/auth/cognito";
import { one, exec } from "@/lib/db/client";
import { USE_MOCKS } from "@/lib/env";
import { json, withUser } from "@/lib/http";
import { unipile } from "@/lib/providers/unipile";
import { deleteUserFile } from "@/lib/storage/files";

/**
 * Delete the account: disconnect Unipile, delete the user's uploaded files from
 * S3, remove the Cognito user, then delete every user-owned row (cascades).
 * Shared companies cache rows stay (no personal data).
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

  // Delete the user's stored files (resume + LinkedIn PDF) from S3/local.
  const files = await one<{ resume_path: string | null; linkedin_pdf_path: string | null }>(
    `select resume_path, linkedin_pdf_path from profiles where user_id = $1`,
    [user.id],
  );
  await deleteUserFile(files?.resume_path);
  await deleteUserFile(files?.linkedin_pdf_path);

  // Remove the Cognito user so they can't simply sign back in (real mode only).
  if (!USE_MOCKS) {
    await cognitoAdminDeleteUser(user.email);
  }

  // Deleting the user cascades to profiles, email_accounts, campaigns, jobs,
  // matches, messages, conversations (all reference users on delete cascade).
  await exec(`delete from users where id = $1`, [user.id]);

  const res = json({ ok: true });
  res.cookies.delete(DEV_USER_COOKIE);
  res.cookies.delete(SESSION_COOKIE);
  return res;
});
