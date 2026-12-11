import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { CelebrationWatcher } from "@/components/CelebrationWatcher";
import { requireUser } from "@/lib/auth/session";
import { getProfile } from "@/lib/auth/user";
import { one } from "@/lib/db/client";
import { sentToday } from "@/lib/sending/window";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const profile = await getProfile(user.id);

  // Users mid-onboarding are routed to their step until it is done.
  if (profile && profile.onboarding_step !== "done") {
    redirect(`/onboarding/${profile.onboarding_step}`);
  }

  const unread = await one<{ n: string }>(
    `select count(*) as n from conversations where user_id = $1 and unread = true`,
    [user.id],
  );

  return (
    <AppShell
      unread={Number(unread?.n ?? 0)}
      sentToday={await sentToday(user.id)}
      dailyLimit={profile?.daily_send_limit ?? 25}
    >
      <CelebrationWatcher />
      {children}
    </AppShell>
  );
}
