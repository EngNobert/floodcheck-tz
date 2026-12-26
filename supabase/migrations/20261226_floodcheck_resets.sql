-- Forgotten password: a 6-digit code goes to the email the person gave when opening the account. reset_email never gives any rights by itself.
alter table public.floodcheck_accounts add column if not exists reset_email text unique;
create table if not exists public.floodcheck_resets (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  account_id uuid not null references public.floodcheck_accounts(id) on delete cascade,
  code_hash text not null, tries int not null default 0, expires_at timestamptz not null, ip_hash text
);
create index if not exists floodcheck_resets_account on public.floodcheck_resets (account_id);
create index if not exists floodcheck_resets_recent on public.floodcheck_resets (created_at);
alter table public.floodcheck_resets enable row level security;
revoke all on public.floodcheck_resets from anon, authenticated;
drop policy if exists "server only" on public.floodcheck_resets;
create policy "server only" on public.floodcheck_resets for all to anon, authenticated using (false) with check (false);
