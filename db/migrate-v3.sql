-- ===========================================================================
-- PromptForge v2 -> v3 migration (roles, bans, app settings)
-- Run AFTER migrate-v2.sql, BEFORE deploying the v3 Worker:
--   psql "$DATABASE_URL" -f db/migrate-v3.sql
-- Idempotent: safe to re-run.
--
-- To make yourself the first admin, either:
--   * set the ADMIN_EMAILS Worker var to your email (comma-separated), or
--   * run:  update users set role = 'admin' where lower(email) = 'you@example.com';
-- ===========================================================================

alter table users add column if not exists role text not null default 'user';
alter table users add column if not exists banned_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'users_role_check'
  ) then
    alter table users
      add constraint users_role_check check (role in ('user', 'admin'));
  end if;
end $$;

create table if not exists app_settings (
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now()
);

insert into app_settings (key, value) values
  ('registration_enabled', 'true'),
  ('bot_protection_mode',  'auto'),
  ('turnstile_site_key',   '')
on conflict (key) do nothing;
