-- Job Swipe App - core account tables.
-- Source of truth for the schema (hand-written SQL, applied by db/apply.ts).
-- Every user-owned table carries user_id; the API scopes every query to the
-- signed-in Cognito sub.

create extension if not exists pgcrypto;

-- users.id is the Cognito user id (sub). Created on first login.
create table if not exists users (
  id          text primary key,
  email       text not null unique,
  name        text,
  created_at  timestamptz not null default now()
);

-- One row per user. Holds onboarding state and sending preferences.
create table if not exists profiles (
  user_id           text primary key references users(id) on delete cascade,
  default_roles     jsonb not null default '[]'::jsonb,   -- string[] (max 3)
  wins              jsonb not null default '[]'::jsonb,   -- string[] (max 3)
  tone              text not null default 'warm',
  linkedin_url      text,
  resume_path       text,
  linkedin_pdf_path text,
  profile_review    jsonb,                                -- { fixes[], highlights[] }
  onboarding_step   text not null default 'email',        -- email|linkedin|roles|wins|done
  daily_send_limit  integer not null default 25,
  sending_hours     jsonb not null default
                      '{"days":[1,2,3,4,5],"start":"08:00","end":"18:00","tz":"America/New_York"}'::jsonb,
  attach_resume     boolean not null default true,
  notify_on_reply   boolean not null default true,
  weekly_digest     boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

-- One active inbox per user for v1.
create table if not exists email_accounts (
  id                 uuid primary key default gen_random_uuid(),
  user_id            text not null references users(id) on delete cascade,
  unipile_account_id text,
  provider           text,                 -- GOOGLE | OUTLOOK
  email              text,
  status             text not null default 'disconnected', -- running|disconnected|errored
  connected_at       timestamptz,
  created_at         timestamptz not null default now()
);
create index if not exists email_accounts_user_idx on email_accounts(user_id);
-- A Unipile account belongs to exactly one user (prevents inbox-takeover by
-- attaching a victim's account_id to another user). Partial: ignores NULLs.
create unique index if not exists email_accounts_unipile_uq
  on email_accounts(unipile_account_id)
  where unipile_account_id is not null;

-- Short-lived state tying a Unipile hosted-auth link back to a user.
create table if not exists oauth_states (
  state       text primary key,
  user_id     text not null references users(id) on delete cascade,
  reconnect   boolean not null default false,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);

-- Campaigns. Refresh cadence fixed at 7 days.
create table if not exists campaigns (
  id                       uuid primary key default gen_random_uuid(),
  user_id                  text not null references users(id) on delete cascade,
  role                     text not null,
  location                 text,
  industry                 text,
  posted_window            text not null default '7d',  -- 24h | 7d | 30d
  company_sizes            jsonb not null default '[]'::jsonb,
  require_recent_funding   boolean not null default false,
  require_headcount_growth boolean not null default false,
  status                   text not null default 'active',  -- active | paused
  last_pulled_at           timestamptz,
  next_pull_at             timestamptz,
  created_at               timestamptz not null default now()
);
create index if not exists campaigns_user_idx on campaigns(user_id);
