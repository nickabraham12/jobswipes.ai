-- Job Swipe App - job / company / match tables.

-- Raw job posts pulled from the job source (Apify). The raw row is kept for
-- debugging. A LinkedIn job id is stored only once per campaign.
create table if not exists jobs (
  id                   uuid primary key default gen_random_uuid(),
  campaign_id          uuid not null references campaigns(id) on delete cascade,
  linkedin_job_id      text not null,
  title                text not null,
  company_name         text,
  company_website      text,
  company_linkedin_url text,
  location             text,
  posted_at            timestamptz,
  job_url              text,
  description          text,
  hiring_team          jsonb,       -- [{ name, title, profileUrl }]
  raw                  jsonb,
  created_at           timestamptz not null default now(),
  unique (campaign_id, linkedin_job_id)
);
create index if not exists jobs_campaign_idx on jobs(campaign_id);

-- Company cache. Reused across users; keyed by ZoomInfo id + domain.
create table if not exists companies (
  id                 uuid primary key default gen_random_uuid(),
  zoominfo_company_id text,
  name               text,
  domain             text unique,
  employees          integer,
  revenue_range      text,
  last_funding       jsonb,        -- { round, date, amount? }
  one_year_growth    numeric,
  news               jsonb,        -- [{ headline, date }]
  scoops             jsonb,        -- [{ type, date, line }]
  org_chart          jsonb,        -- cached org chart for deep-dive
  enriched_at        timestamptz
);

-- One card in the deck. Only email_status = 'valid' rows become 'ready'.
create table if not exists matches (
  id                   uuid primary key default gen_random_uuid(),
  campaign_id          uuid not null references campaigns(id) on delete cascade,
  job_id               uuid not null references jobs(id) on delete cascade,
  company_id           uuid references companies(id),
  user_id              text not null references users(id) on delete cascade,
  contact_name         text,
  contact_title        text,
  contact_email        text,
  contact_linkedin_url text,
  contact_rule         text,      -- hiring_team | team_leader | most_senior
  zoominfo_person_id   text,
  email_status         text,      -- valid | invalid | catchall | unknown
  signals              jsonb,     -- [{ type, date, line }]
  angle                text,      -- funding | news | common_ground | proof | short
  facts_used           jsonb,     -- string[]
  draft_subject        text,
  draft_body           text,
  state                text not null default 'building', -- building|ready|queued|sent|passed|failed
  fail_reason          text,
  created_at           timestamptz not null default now()
);
create index if not exists matches_campaign_idx on matches(campaign_id);
create index if not exists matches_user_state_idx on matches(user_id, state);
-- A contact email can only be sent once per user across all campaigns. Enforced
-- at send time in code; this partial unique index backs it for sent rows.
create unique index if not exists matches_user_contact_sent_uniq
  on matches(user_id, lower(contact_email))
  where state in ('queued', 'sent');
