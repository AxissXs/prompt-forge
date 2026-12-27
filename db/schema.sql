-- ===========================================================================
-- PromptForge v2 — NeonDB (Postgres) schema
-- Run against your Neon database:  psql "$DATABASE_URL" -f db/schema.sql
-- (or paste into the Neon SQL editor). Safe to re-run: idempotent.
-- Upgrading an existing v1 database? Use db/migrate-v2.sql, then
-- db/migrate-v3.sql (roles, bans, app settings).
-- ===========================================================================

create extension if not exists "pgcrypto";        -- gen_random_uuid()

-- ── Users ──────────────────────────────────────────────────────────────────
create table if not exists users (
  id            uuid primary key default gen_random_uuid(),
  email         text unique not null,
  username      text unique not null,
  password_hash text not null,                      -- v1$<iter>$<salt>$<hash> (PBKDF2-SHA256)
  display_name  text,
  avatar_url    text,
  website_url   text,
  social_links  jsonb default '[]'::jsonb,
  role          text not null default 'user' check (role in ('user', 'admin')),
  banned_at     timestamptz,                       -- non-null = account suspended
  data_opt_out  boolean not null default false,    -- true = excluded from analytics/tuning use
  created_at    timestamptz not null default now()
);
-- case-insensitive uniqueness for login / profile lookup
create unique index if not exists users_email_lower_idx    on users (lower(email));
create unique index if not exists users_username_lower_idx on users (lower(username));

-- ── Auth sessions (opaque bearer tokens, stored SHA-256 hashed) ───────────
create table if not exists auth_sessions (
  token_hash text primary key,                      -- sha256(token) hex
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days'
);
create index if not exists idx_auth_sessions_user on auth_sessions(user_id);

-- ── Ideas (sessions) ────────────────────────────────────────────────────────
-- client_id is the browser-generated id of the author's local session; the
-- pair (user_id, client_id) is the stable identity used for publish/sync
-- upserts. project_name/one_liner/project_type/tags are denormalized from
-- the data snapshot for cheap Explore listings.
create table if not exists ideas (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  client_id    text,
  name         text not null,
  data         jsonb not null,                       -- full FormData snapshot
  project_name text not null default '',
  one_liner    text not null default '',
  project_type text not null default 'webapp',
  tags         jsonb not null default '[]'::jsonb,
  is_public    boolean not null default false,
  likes        integer not null default 0,
  updated_at   timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create unique index if not exists idx_ideas_user_client
  on ideas (user_id, client_id) where client_id is not null;
create index if not exists idx_ideas_user   on ideas(user_id);
create index if not exists idx_ideas_public on ideas(is_public) where is_public;

-- ── Templates ───────────────────────────────────────────────────────────────
create table if not exists templates (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  client_id    text,
  name         text not null,
  content      text not null,
  project_type text not null,
  is_public    boolean not null default false,
  likes        integer not null default 0,
  uses         integer not null default 0,
  updated_at   timestamptz not null default now(),
  created_at   timestamptz not null default now()
);
create unique index if not exists idx_templates_user_client
  on templates (user_id, client_id) where client_id is not null;
create index if not exists idx_templates_user   on templates(user_id);
create index if not exists idx_templates_public on templates(is_public) where is_public;

-- ── Private share links for ideas ───────────────────────────────────────────
create table if not exists share_links (
  token       text primary key,                      -- random url-safe token
  idea_id     uuid not null references ideas(id) on delete cascade,
  owner_id    uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now()
);

-- ── Likes (idempotent per user/item) ────────────────────────────────────────
create table if not exists likes (
  user_id   uuid not null references users(id) on delete cascade,
  item_kind text not null check (item_kind in ('template','idea')),
  item_id   uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, item_kind, item_id)
);

-- ── Login throttling (failed attempts per email+ip, last 15 minutes) ───────
create table if not exists login_attempts (
  email      text not null,
  ip         text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_login_attempts_lookup
  on login_attempts (email, ip, created_at desc);

-- ── App settings (admin-editable runtime config; secrets stay in env) ──────
create table if not exists app_settings (
  key        text primary key,                     -- registration_enabled | bot_protection_mode | turnstile_site_key
  value      text not null,
  updated_at timestamptz not null default now()
);
insert into app_settings (key, value) values
  ('registration_enabled', 'true'),
  ('bot_protection_mode',  'auto'),
  ('turnstile_site_key',   '')
on conflict (key) do nothing;

-- ── Marketplace (freelancer/team listings + inquiries) ─────────────────────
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
