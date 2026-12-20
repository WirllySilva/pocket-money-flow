-- Run once in the SQL Editor of a dedicated Supabase project as postgres.
-- This schema does not contain financial records, profile IDs, or passwords.
begin;

create schema if not exists pmf_private;
revoke all on schema pmf_private from public, anon, authenticated;

create table if not exists pmf_private.installations (
  id uuid primary key default gen_random_uuid(),
  token_hash bytea not null unique,
  platform text not null check (platform in ('Android', 'iOS', 'Windows', 'macOS', 'Linux', 'Other')),
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists pmf_last_seen_idx on pmf_private.installations (last_seen desc);
create table if not exists pmf_private.revoked_tokens (
  token_hash bytea primary key,
  revoked_at timestamptz not null default now()
);
create table if not exists pmf_private.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table pmf_private.installations enable row level security;
alter table pmf_private.revoked_tokens enable row level security;
alter table pmf_private.admins enable row level security;
revoke all on all tables in schema pmf_private from public, anon, authenticated;

-- Public write-only endpoint. Possession of a random token is required to
-- update an existing installation. Real timestamps are set by PostgreSQL.
create or replace function public.pmf_record_access(p_token text, p_platform text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare token_digest bytea;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' or p_platform is null
      or p_platform not in ('Android', 'iOS', 'Windows', 'macOS', 'Linux', 'Other') then
    raise exception 'Invalid access record' using errcode = '22023';
  end if;
  token_digest := pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8'));
  -- Serialize a heartbeat with consent revocation for the same token.
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_token, 0));
  if exists (select 1 from pmf_private.revoked_tokens where token_hash = token_digest) then
    return true;
  end if;
  insert into pmf_private.installations as existing (token_hash, platform)
    values (token_digest, p_platform)
  on conflict (token_hash) do update set last_seen = now(), platform = excluded.platform
    where existing.last_seen < now() - interval '30 seconds';
  return true;
end;
$$;

create or replace function public.pmf_revoke_access(p_token text)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare token_digest bytea;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    raise exception 'Invalid access token' using errcode = '22023';
  end if;
  token_digest := pg_catalog.sha256(pg_catalog.convert_to(p_token, 'UTF8'));
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_token, 0));
  delete from pmf_private.installations where token_hash = token_digest;
  -- A short-lived hash-only tombstone prevents a delayed heartbeat from
  -- recreating the revoked installation. It is not included in metrics.
  insert into pmf_private.revoked_tokens (token_hash) values (token_digest)
    on conflict (token_hash) do nothing;
  return true;
end;
$$;

-- Private read-only endpoint. Having a normal Auth account is insufficient;
-- access requires an administrator UUID explicitly inserted by the owner.
create or replace function public.pmf_admin_snapshot()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare result jsonb;
begin
  if auth.uid() is null or not exists (select 1 from pmf_private.admins where user_id = auth.uid()) then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  with active_records as (
    select id, platform, first_seen, last_seen, last_seen >= now() - interval '2 minutes' as online
    from pmf_private.installations where last_seen >= now() - interval '90 days'
  ), stats as (
    select count(*) as total,
      count(*) filter (where online) as online,
      count(*) filter (where (last_seen at time zone 'America/Fortaleza')::date = (now() at time zone 'America/Fortaleza')::date) as today,
      count(*) filter (where last_seen >= now() - interval '7 days') as week,
      count(*) filter (where (first_seen at time zone 'America/Fortaleza')::date = (now() at time zone 'America/Fortaleza')::date) as new_today
    from active_records
  )
  select jsonb_build_object('generated_at', now(), 'stats', (select to_jsonb(stats) from stats),
    'installations', coalesce((select jsonb_agg(to_jsonb(recent) order by recent.last_seen desc)
      from (select * from active_records order by last_seen desc limit 500) as recent), '[]'::jsonb))
    into result;
  return result;
end;
$$;

revoke all on function public.pmf_record_access(text, text) from public, anon, authenticated;
revoke all on function public.pmf_revoke_access(text) from public, anon, authenticated;
revoke all on function public.pmf_admin_snapshot() from public, anon, authenticated;
grant execute on function public.pmf_record_access(text, text) to anon;
grant execute on function public.pmf_revoke_access(text) to anon;
grant execute on function public.pmf_admin_snapshot() to authenticated;

-- Daily retention. Supabase Cron is required; setup fails as a transaction
-- rather than silently leaving data without a deletion schedule.
create extension if not exists pg_cron with schema pg_catalog;
select cron.schedule('pmf-access-retention', '17 3 * * *', $job$
  delete from pmf_private.installations where last_seen < now() - interval '90 days';
  delete from pmf_private.revoked_tokens where revoked_at < now() - interval '90 days';
$job$);

commit;

-- AFTER creating your only administrator under Authentication > Users,
-- replace the commented UUID below with that user's ID and execute separately.
-- insert into pmf_private.admins (user_id) values ('YOUR_ADMIN_USER_UUID'::uuid)
--   on conflict do nothing;
