-- ============================================================
-- WCE FindIt — Complete Supabase Backend Setup
-- Run this entire script once in Supabase -> SQL Editor -> New Query
-- ============================================================

-- 1. Enforce @walchandsangli.ac.in on ALL signups & email updates
create or replace function public.enforce_walchand_email()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email is null or lower(new.email) !~ '^[^@\s]+@walchandsangli\.ac\.in$' then
    raise exception 'Access restricted: Only @walchandsangli.ac.in email addresses are allowed.';
  end if;
  return new;
end;
$$;

drop trigger if exists check_walchand_email_trigger on auth.users;
create trigger check_walchand_email_trigger
  before insert or update of email on auth.users
  for each row
  execute function public.enforce_walchand_email();

-- 2. Helper function for Row-Level Security (RLS)
create or replace function public.is_walchand_user()
returns boolean
language sql
stable
as $$
  select auth.uid() is not null
    and lower(coalesce(auth.jwt() ->> 'email', '')) ~ '^[^@\s]+@walchandsangli\.ac\.in$';
$$;

-- 3. Reports table (Lost & Found items)
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  user_email text not null,
  poster_name text not null,
  type text not null check (type in ('lost', 'found')),
  item_name text not null check (char_length(trim(item_name)) between 2 and 90),
  category text not null,
  campus_area text not null check (char_length(trim(campus_area)) between 2 and 90),
  item_date date not null,
  description text default '' check (char_length(description) <= 400),
  photo_url text default '',
  photo_path text default '',
  status text not null default 'active' check (status in ('active', 'resolved')),
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_created_at on public.reports (created_at desc);
create index if not exists idx_reports_user_id on public.reports (user_id);

alter table public.reports enable row level security;

drop policy if exists "Walchand students can view reports" on public.reports;
create policy "Walchand students can view reports"
  on public.reports for select
  using (public.is_walchand_user());

drop policy if exists "Walchand students can insert own reports" on public.reports;
create policy "Walchand students can insert own reports"
  on public.reports for insert
  with check (
    public.is_walchand_user()
    and auth.uid() = user_id
    and lower(user_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

drop policy if exists "Owners can update own reports" on public.reports;
create policy "Owners can update own reports"
  on public.reports for update
  using (public.is_walchand_user() and auth.uid() = user_id)
  with check (public.is_walchand_user() and auth.uid() = user_id);

drop policy if exists "Owners can delete own reports" on public.reports;
create policy "Owners can delete own reports"
  on public.reports for delete
  using (public.is_walchand_user() and auth.uid() = user_id);

-- 4. Claims table (Students claiming or reporting sightings)
create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.reports(id) on delete cascade,
  report_owner_id uuid not null references auth.users(id) on delete cascade,
  claimer_id uuid not null references auth.users(id) on delete cascade,
  claimer_email text not null,
  claimer_name text not null,
  message text not null check (char_length(trim(message)) between 3 and 400),
  created_at timestamptz not null default now()
);

create index if not exists idx_claims_report_id on public.claims (report_id);
create index if not exists idx_claims_owner_id on public.claims (report_owner_id);

alter table public.claims enable row level security;

drop policy if exists "Involved Walchand students can view claims" on public.claims;
create policy "Involved Walchand students can view claims"
  on public.claims for select
  using (
    public.is_walchand_user()
    and (auth.uid() = claimer_id or auth.uid() = report_owner_id)
  );

drop policy if exists "Walchand students can submit claims" on public.claims;
create policy "Walchand students can submit claims"
  on public.claims for insert
  with check (
    public.is_walchand_user()
    and auth.uid() = claimer_id
    and auth.uid() <> report_owner_id
    and lower(claimer_email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );

-- 5. Storage bucket for item photos
insert into storage.buckets (id, name, public)
values ('item-photos', 'item-photos', true)
on conflict (id) do nothing;

drop policy if exists "Public read for item photos" on storage.objects;
create policy "Public read for item photos"
  on storage.objects for select
  using (bucket_id = 'item-photos');

drop policy if exists "Walchand students can upload own photos" on storage.objects;
create policy "Walchand students can upload own photos"
  on storage.objects for insert
  with check (
    bucket_id = 'item-photos'
    and public.is_walchand_user()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "Walchand students can delete own photos" on storage.objects;
create policy "Walchand students can delete own photos"
  on storage.objects for delete
  using (
    bucket_id = 'item-photos'
    and public.is_walchand_user()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
