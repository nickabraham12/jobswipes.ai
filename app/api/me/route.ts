import { getProfile } from "@/lib/auth/user";
import { one } from "@/lib/db/client";
import { json, withUser } from "@/lib/http";
import { sentToday } from "@/lib/sending/window";

/** Current user + profile + shell counts (unread, sends today). */
export const GET = withUser(async (user) => {
  const profile = await getProfile(user.id);
  const unreadRow = await one<{ n: string }>(
    `select count(*) as n from conversations where user_id = $1 and unread = true`,
    [user.id],
  );
  const emailAccount = await one<{ provider: string | null; email: string | null; status: string }>(
    `select provider, email, status from email_accounts where user_id = $1 order by connected_at desc nulls last limit 1`,
    [user.id],
  );
  return json({
    user,
    profile,
    emailAccount,
    unread: Number(unreadRow?.n ?? 0),
    sentToday: await sentToday(user.id),
    dailyLimit: profile?.daily_send_limit ?? 25,
  });
});
