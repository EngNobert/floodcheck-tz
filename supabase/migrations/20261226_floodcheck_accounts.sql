-- FloodCheck accounts: phone number + password. Only the edge functions (service role) touch these tables.
create table if not exists public.floodcheck_accounts (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  phone text unique check (phone ~ '^255[67][0-9]{8}$'),
  email text unique, user_id uuid unique references auth.users(id) on delete cascade, -- the makers log in with their verified admin email instead of a phone
  free boolean not null default false, -- full access without paying: makers, and people the owner chooses
  brand_name text, brand_contact text, brand_logo text,
  name text not null check (char_length(name) between 3 and 80),
  pass_salt text, pass_hash text, check (phone is not null and pass_hash is not null or user_id is not null),
  fails int not null default 0, locked_until timestamptz,
  ip_hash text, last_seen_at timestamptz not null default now()
);
create index if not exists floodcheck_accounts_ip on public.floodcheck_accounts (ip_hash, created_at);
create table if not exists public.floodcheck_sessions (
  token_hash text primary key,
  account_id uuid not null references public.floodcheck_accounts(id) on delete cascade,
  created_at timestamptz not null default now(), expires_at timestamptz not null
);
create index if not exists floodcheck_sessions_account on public.floodcheck_sessions (account_id);
create table if not exists public.floodcheck_work (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.floodcheck_accounts(id) on delete cascade,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  tool text not null check (tool in ('flood','harvest','pond','farm')),
  plot text not null, place text not null default '', lat double precision not null, lon double precision not null,
  summary jsonb not null default '{}', setup jsonb not null default '{}',
  unique (account_id, tool, plot)
);
create index if not exists floodcheck_work_recent on public.floodcheck_work (account_id, updated_at desc);
alter table public.floodcheck_payments add column if not exists account_id uuid references public.floodcheck_accounts(id) on delete set null;
create index if not exists floodcheck_payments_account on public.floodcheck_payments (account_id);

do $$ declare t text; begin
  foreach t in array array['floodcheck_accounts','floodcheck_sessions','floodcheck_work'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('drop policy if exists "server only" on public.%I', t);
    execute format('create policy "server only" on public.%I for all to anon, authenticated using (false) with check (false)', t);
  end loop; end $$;

alter table public.floodcheck_certificates add column if not exists account_id uuid references public.floodcheck_accounts(id) on delete set null;
alter table public.floodcheck_certificates alter column payment_id drop not null;
create index if not exists floodcheck_certificates_account on public.floodcheck_certificates (account_id, created_at);

-- existing FloodCheck admins get in free with the email and password they already have
insert into public.floodcheck_accounts (email, user_id, name, free)
select lower(u.email), u.id, 'FloodCheck Maker', true from public.floodcheck_admins a join auth.users u on u.id = a.user_id where u.email_confirmed_at is not null
on conflict do nothing;

-- one plot for a week, with every tool
insert into public.floodcheck_plans (code, name, amount_tzs, reports, days, sort, active, kind)
values ('plot7', 'One plot – 1 week', 5000, 1, 7, 0, true, 'plot')
on conflict (code) do update set name = excluded.name, amount_tzs = excluded.amount_tzs, reports = excluded.reports, days = excluded.days, sort = excluded.sort, active = true, kind = excluded.kind;
