-- ===========================================================================
-- PromptForge v1 → v2 migration (idempotent — safe to run more than once)
-- Run in psql or the Neon SQL editor BEFORE deploying the v2 Worker.
--
-- BREAKING CHANGES (by design):
--   * Passwords: v1 used Node scrypt; v2 uses WebCrypto PBKDF2 (Workers have
--     no scryptSync). Existing password hashes cannot be verified by v2, so
--     users must re-register (their public content and local data survive;
--     only the login credential resets).
--   * Sessions: tokens are now stored SHA-256 hashed — all old sessions are
--     invalidated (everyone signs in again). The table is recreated below.
-- ===========================================================================

-- ── Users: case-insensitive login uniqueness ───────────────────────────────
create unique index if not exists users_email_lower_idx    on users (lower(email));
create unique index if not exists users_username_lower_idx on users (lower(username));

-- ── Auth sessions: plaintext token column → hashed token_hash ─────────────
drop table if exists auth_sessions;
create table auth_sessions (
  token_hash text primary key,
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null default now() + interval '30 days'
);
create index if not exists idx_auth_sessions_user on auth_sessions(user_id);

-- ── Ideas: client identity + denormalized Explore columns + likes ─────────
alter table ideas add column if not exists client_id    text;
alter table ideas add column if not exists project_name text not null default '';
alter table ideas add column if not exists one_liner    text not null default '';
alter table ideas add column if not exists project_type text not null default 'webapp';
alter table ideas add column if not exists tags         jsonb not null default '[]'::jsonb;
alter table ideas add column if not exists likes        integer not null default 0;

-- Backfill denormalized columns from the stored snapshots.
update ideas set
  project_name = coalesce(data->'vision'->>'projectName', ''),
  one_liner    = coalesce(data->'vision'->>'oneLiner', ''),
  project_type = coalesce(nullif(data->'vision'->>'projectType', ''), 'webapp')
where project_name = '' and one_liner = '';

-- Backfill idea like counters from the likes table (v1 could double-count).
update ideas i set likes = (
  select count(*) from likes l where l.item_kind = 'idea' and l.item_id = i.id
);

create unique index if not exists idx_ideas_user_client
  on ideas (user_id, client_id) where client_id is not null;

-- ── Templates: client identity ─────────────────────────────────────────────
alter table templates add column if not exists client_id text;
create unique index if not exists idx_templates_user_client
  on templates (user_id, client_id) where client_id is not null;

-- ── Login throttling ────────────────────────────────────────────────────────
create table if not exists login_attempts (
  email      text not null,
  ip         text not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_login_attempts_lookup
  on login_attempts (email, ip, created_at desc);
