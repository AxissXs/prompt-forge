-- ===========================================================================
-- PromptForge v3 -> v4 migration (data opt-out + marketplace)
-- Run AFTER migrate-v3.sql, BEFORE deploying the v4 (2.1.0) Worker:
--   psql "$DATABASE_URL" -f db/migrate-v4.sql
-- Idempotent: safe to re-run. Existing data is untouched.
--
-- Adds:
--   * users.data_opt_out — when true, the user's ideas/templates are excluded
--     from analytics/tuning surfaces (e.g. admin top-content lists). Their
--     data is still saved and synced for their own access.
--   * marketplace_listings / marketplace_inquiries — freelancer/team
--     marketplace (one listing per user; inquiries from signed-in users).
-- ===========================================================================

alter table users add column if not exists data_opt_out boolean not null default false;

create table if not exists marketplace_listings (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null unique references users(id) on delete cascade,
  title         text not null,
  bio           text not null default '',
  skills        jsonb not null default '[]'::jsonb,
  rate          text,
  availability  text not null default 'Open to projects',
  website_url   text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table if not exists marketplace_inquiries (
  id            uuid primary key default gen_random_uuid(),
  listing_id    uuid not null references marketplace_listings(id) on delete cascade,
  from_user_id  uuid not null references users(id) on delete cascade,
  from_username text not null,
  message       text not null,
  contact       text,
  created_at    timestamptz not null default now()
);

create index if not exists idx_marketplace_inquiries_listing
  on marketplace_inquiries (listing_id, created_at desc);
