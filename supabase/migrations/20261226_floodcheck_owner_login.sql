-- Owner login by email code. A login (website or phone app) is one row in floodcheck_devices: revoke it and both its login and its SMS key stop.
alter table public.floodcheck_devices alter column key_hash drop not null; -- a website login has no SMS key
alter table public.floodcheck_devices add column if not exists user_id uuid references auth.users(id) on delete cascade;
alter table public.floodcheck_devices add column if not exists login_hash text unique;
alter table public.floodcheck_devices add column if not exists login_until timestamptz;
create index if not exists floodcheck_devices_user on public.floodcheck_devices (user_id);

create table if not exists public.floodcheck_codes (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users(id) on delete cascade,
  code_hash text not null, tries int not null default 0, expires_at timestamptz not null, ip_hash text
);
create index if not exists floodcheck_codes_recent on public.floodcheck_codes (created_at);
create index if not exists floodcheck_codes_user on public.floodcheck_codes (user_id);
alter table public.floodcheck_codes enable row level security;
revoke all on public.floodcheck_codes from anon, authenticated;
drop policy if exists "server only" on public.floodcheck_codes;
create policy "server only" on public.floodcheck_codes for all to anon, authenticated using (false) with check (false);
drop policy if exists "server only" on public.floodcheck_devices;
create policy "server only" on public.floodcheck_devices for all to anon, authenticated using (false) with check (false);
