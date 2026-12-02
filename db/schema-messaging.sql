-- Job Swipe App - messaging, conversations, cost log, webhook de-dup.

-- Outbound and inbound emails.
create table if not exists messages (
  id              uuid primary key default gen_random_uuid(),
  match_id        uuid not null references matches(id) on delete cascade,
  user_id         text not null references users(id) on delete cascade,
  direction       text not null,              -- out | in
  unipile_email_id text,
  thread_id       text,
  subject         text,
  body            text,
  sent_at         timestamptz,
  received_at     timestamptz,
  classification  text,                       -- reply | out_of_office | bounce | auto_other
  created_at      timestamptz not null default now()
);
create index if not exists messages_match_idx on messages(match_id);
-- Idempotency: a Unipile email id is only ever stored once.
create unique index if not exists messages_unipile_email_uniq
  on messages(unipile_email_id) where unipile_email_id is not null;

-- One per sent card; drives the inbox.
create table if not exists conversations (
  id              uuid primary key default gen_random_uuid(),
  match_id        uuid not null references matches(id) on delete cascade,
  user_id         text not null references users(id) on delete cascade,
  status          text not null default 'sent',  -- sent|replied|interested|not_interested|out_of_office|bounced
  unread          boolean not null default false,
  celebrated      boolean not null default false, -- shown in "They replied!" yet?
  last_message_at timestamptz,
  created_at      timestamptz not null default now()
);
create index if not exists conversations_user_idx on conversations(user_id);
create unique index if not exists conversations_match_uniq on conversations(match_id);

-- Cost and debugging log - every provider call lands here.
create table if not exists provider_calls (
  id           uuid primary key default gen_random_uuid(),
  user_id      text references users(id) on delete set null,
  provider     text not null,
  endpoint     text not null,
  credits_used numeric not null default 0,
  cost_usd     numeric not null default 0,
  status       text not null default 'ok',
  created_at   timestamptz not null default now()
);
create index if not exists provider_calls_user_idx on provider_calls(user_id);

-- Global bad-email list: a bounce hides an address from every user forever.
create table if not exists bad_emails (
  email      text primary key,
  reason     text,
  created_at timestamptz not null default now()
);

-- Idempotency log for inbound webhooks (process a delivery at most once).
create table if not exists webhook_events (
  id          text primary key,     -- provider event id
  provider    text not null,
  created_at  timestamptz not null default now()
);
