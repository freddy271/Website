-- Lead finder (Google Places search) and website audits.

-- ---------------------------------------------------------------- businesses: Google listing + audit
alter table public.businesses
  add column if not exists google_place_id text,
  add column if not exists google_maps_url text,
  add column if not exists google_rating numeric(2,1) check (google_rating is null or (google_rating >= 0 and google_rating <= 5)),
  add column if not exists google_review_count integer check (google_review_count is null or google_review_count >= 0),
  -- Latest website audit: scores, checks and talking points (shape in src/lib/audit.ts).
  add column if not exists website_audit jsonb,
  add column if not exists website_audited_at timestamptz,
  -- Overall verdict of the latest audit, for filtering and badges.
  add column if not exists website_verdict text check (website_verdict in ('good','needs_work','outdated','unreachable'));

-- The same Google listing can only be added once per user.
create unique index if not exists businesses_owner_place_unique
  on public.businesses (owner_id, google_place_id) where google_place_id is not null;

-- Changing the website invalidates the old audit.
create or replace function public.businesses_clear_stale_audit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.website is distinct from old.website
     and new.website_audit is not distinct from old.website_audit then
    new.website_audit = null;
    new.website_audited_at = null;
    new.website_verdict = null;
  end if;
  return new;
end $$;
drop trigger if exists businesses_clear_stale_audit on public.businesses;
create trigger businesses_clear_stale_audit before update on public.businesses
  for each row execute function public.businesses_clear_stale_audit();

-- ---------------------------------------------------------------- settings: monthly search cap
alter table public.settings
  add column if not exists places_monthly_limit integer not null default 1000 check (places_monthly_limit >= 0);

-- ---------------------------------------------------------------- lead searches (usage counter)
-- One row per paid Google Places request, so the app can stay inside the free monthly allowance.
create table if not exists public.lead_searches (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  query text not null,
  result_count integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists lead_searches_owner_created on public.lead_searches (owner_id, created_at desc);

alter table public.lead_searches enable row level security;
drop policy if exists "owner can read" on public.lead_searches;
drop policy if exists "owner can insert" on public.lead_searches;
drop policy if exists "owner can delete" on public.lead_searches;
create policy "owner can read" on public.lead_searches for select to authenticated using (owner_id = (select auth.uid()));
create policy "owner can insert" on public.lead_searches for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner can delete" on public.lead_searches for delete to authenticated using (owner_id = (select auth.uid()));
revoke all on public.lead_searches from anon;
grant select, insert, delete on public.lead_searches to authenticated;
