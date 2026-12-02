import "server-only";

import { one } from "@/lib/db/client";

export type User = { id: string; email: string; name: string | null };
export type Profile = {
  user_id: string;
  default_roles: string[];
  wins: string[];
  tone: string;
  linkedin_url: string | null;
  resume_path: string | null;
  linkedin_pdf_path: string | null;
  profile_review: unknown;
  onboarding_step: string;
  daily_send_limit: number;
  sending_hours: { days: number[]; start: string; end: string; tz: string };
  attach_resume: boolean;
  notify_on_reply: boolean;
  weekly_digest: boolean;
};

/**
 * Find a user by email, creating the user + default profile on first login.
 * `id` is the Cognito sub when provided; otherwise derived from the email (dev).
 */
export async function ensureUser(email: string, name?: string, id?: string): Promise<User> {
  const existing = await one<User>(`select id, email, name from users where email = $1`, [email]);
  if (existing) return existing;

  const userId = id ?? `u_${email.replace(/[^a-z0-9]/gi, "_").toLowerCase()}`;
  const created = await one<User>(
    `insert into users (id, email, name) values ($1, $2, $3)
     on conflict (id) do update set email = excluded.email
     returning id, email, name`,
    [userId, email, name ?? null],
  );
  // First-login profile with defaults (25 sends/day, weekdays 8-6, etc.).
  await one(
    `insert into profiles (user_id, onboarding_step) values ($1, 'email')
     on conflict (user_id) do nothing returning user_id`,
    [userId],
  );
  return created!;
}

export async function getProfile(userId: string): Promise<Profile | null> {
  return one<Profile>(`select * from profiles where user_id = $1`, [userId]);
}
