import { one } from "@/lib/db/client";

export type SendingHours = { days: number[]; start: string; end: string; tz: string };

/** Count of emails the user has sent today (drives the daily cap + UI). */
export async function sentToday(userId: string): Promise<number> {
  const row = await one<{ n: string }>(
    `select count(*) as n from messages
     where user_id = $1 and direction = 'out' and sent_at >= date_trunc('day', now())`,
    [userId],
  );
  return Number(row?.n ?? 0);
}

/** Whether `now` falls inside the user's configured sending window. */
export function withinSendingHours(hours: SendingHours, now = new Date()): boolean {
  // Simple local-time check (tz handling is approximate in the shell build).
  const day = now.getDay(); // 0=Sun..6=Sat
  if (!hours.days.includes(day)) return false;
  const [sh, sm] = hours.start.split(":").map(Number);
  const [eh, em] = hours.end.split(":").map(Number);
  const mins = now.getHours() * 60 + now.getMinutes();
  return mins >= sh * 60 + sm && mins <= eh * 60 + em;
}
