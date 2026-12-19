-- AgencyOS database schema
-- Every table has owner_id = the signed-in Supabase user, enforced by Row Level Security.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- helpers
create or replace function public.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ---------------------------------------------------------------- settings
create table public.settings (
  owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  business_name text not null default 'My Web Agency',
  owner_name text,
  email text,
  phone text,
  address text,
  website text,
  tax_id text,
  currency text not null default 'USD',
  tax_rate numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 100),
  invoice_prefix text not null default 'INV-',
  next_invoice_number integer not null default 1001 check (next_invoice_number > 0),
  payment_terms_days integer not null default 14 check (payment_terms_days >= 0),
  invoice_footer text default 'Thank you for your business!',
  payment_instructions text,
  sample_data_loaded boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- businesses (leads + clients)
create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text,
  contact_name text,
  phone text,
  email text,
  address text,
  city text,
  website text,
  facebook text,
  instagram text,
  linkedin text,
  other_social text,
  notes text,
  estimated_value numeric(12,2) not null default 0 check (estimated_value >= 0),
  lead_source text,
  stage text not null default 'new_lead' check (stage in
    ('new_lead','researching','ready_to_contact','contacted','follow_up_needed',
     'interested','negotiating','proposal_sent','won','lost')),
  stage_position double precision not null default 0,
  stage_changed_at timestamptz not null default now(),
  won_at timestamptz,
  lost_at timestamptz,
  lost_reason text,
  client_status text check (client_status in ('active','inactive','former')),
  client_since date,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.businesses (owner_id, stage);
create index on public.businesses (owner_id, client_status);

create table public.stage_history (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  from_stage text,
  to_stage text not null,
  changed_at timestamptz not null default now()
);
create index on public.stage_history (business_id);

-- ---------------------------------------------------------------- communication
create table public.calls (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  called_at timestamptz not null default now(),
  duration_minutes integer not null default 0 check (duration_minutes >= 0),
  phone text,
  outcome text not null check (outcome in
    ('no_answer','voicemail','spoke_with_owner','interested','not_interested','call_back_later','deal_closed')),
  notes text,
  follow_up_date date,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.calls (business_id, called_at desc);

create table public.email_templates (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text not null default 'other' check (category in
    ('initial_offer','follow_up','interested','pricing','completion','payment_reminder','other')),
  subject text not null,
  body text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.emails (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete cascade,
  direction text not null default 'sent' check (direction in ('sent','received')),
  counterpart_email text,             -- recipient (sent) or sender (received)
  subject text not null,
  body text,
  sent_at timestamptz not null default now(),
  status text not null default 'sent' check (status in
    ('draft','sent','opened','replied','no_response','bounced','received')),
  follow_up_date date,
  template_id uuid references public.email_templates(id) on delete set null,
  provider text not null default 'manual' check (provider in ('manual','gmail')),
  external_id text,                   -- reserved for Gmail message id
  external_thread_id text,            -- reserved for Gmail thread id
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.emails (business_id, sent_at desc);

-- ---------------------------------------------------------------- clients: services
create table public.client_services (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  category text not null default 'website_development' check (category in
    ('website_development','maintenance','hosting','other')),
  billing text not null default 'one_time' check (billing in ('one_time','monthly','yearly')),
  price numeric(12,2) not null default 0 check (price >= 0),
  start_date date not null default current_date,
  end_date date,
  active boolean not null default true,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.client_services (business_id);

-- ---------------------------------------------------------------- projects
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  price numeric(12,2) not null default 0 check (price >= 0),
  start_date date,
  deadline date,
  status text not null default 'not_started' check (status in
    ('not_started','planning','design','development','client_review','revisions','completed','delivered')),
  description text,
  dev_notes text,
  completed_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.projects (business_id);

create table public.project_checklist_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  project_id uuid not null references public.projects(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  done boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);
create index on public.project_checklist_items (project_id, position);

-- ---------------------------------------------------------------- tasks
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (length(trim(title)) > 0),
  description text,
  business_id uuid references public.businesses(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  kind text not null default 'task' check (kind in ('task','follow_up')),
  priority text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  due_date date,
  status text not null default 'todo' check (status in ('todo','in_progress','done')),
  completed_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.tasks (owner_id, status, due_date);

-- ---------------------------------------------------------------- invoices
create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  project_id uuid references public.projects(id) on delete set null,
  invoice_number text not null,
  issue_date date not null default current_date,
  due_date date not null default (current_date + 14),
  status text not null default 'draft' check (status in ('draft','sent','viewed','cancelled')),
  tax_rate numeric(5,2) not null default 0 check (tax_rate >= 0 and tax_rate <= 100),
  notes text,
  sent_at timestamptz,
  viewed_at timestamptz,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (owner_id, invoice_number),
  check (due_date >= issue_date)
);
create index on public.invoices (business_id);

create table public.invoice_items (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete cascade,
  description text not null check (length(trim(description)) > 0),
  quantity numeric(12,2) not null default 1 check (quantity > 0),
  unit_price numeric(12,2) not null default 0 check (unit_price >= 0),
  category text not null default 'website_development' check (category in
    ('website_development','maintenance','hosting','other')),
  position integer not null default 0
);
create index on public.invoice_items (invoice_id, position);

-- ---------------------------------------------------------------- money in / out
-- Every real payment received is a row here. Invoice payments carry invoice_id.
create table public.income (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  business_id uuid references public.businesses(id) on delete set null,
  invoice_id uuid references public.invoices(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  received_on date not null default current_date,
  category text not null default 'website_development' check (category in
    ('website_development','maintenance','hosting','other')),
  method text not null default 'bank_transfer' check (method in
    ('bank_transfer','card','cash','paypal','stripe','check','other')),
  reference text,
  notes text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.income (owner_id, received_on);
create index on public.income (invoice_id);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  spent_on date not null default current_date,
  category text not null default 'other' check (category in
    ('ai_subscriptions','hosting','domains','software','advertising','other')),
  vendor text,
  description text,
  is_recurring boolean not null default false,
  project_id uuid references public.projects(id) on delete set null,
  is_sample boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on public.expenses (owner_id, spent_on);

-- ---------------------------------------------------------------- activity log (feeds dashboard + timelines)
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,       -- lead_created, stage_changed, call, email, payment, project_status, invoice_created, client_converted
  title text not null,
  business_id uuid references public.businesses(id) on delete cascade,
  project_id uuid references public.projects(id) on delete cascade,
  invoice_id uuid references public.invoices(id) on delete cascade,
  amount numeric(12,2),
  occurred_at timestamptz not null default now()
);
create index on public.activity_log (owner_id, occurred_at desc);
create index on public.activity_log (business_id, occurred_at desc);
create index on public.activity_log (project_id, occurred_at desc);

-- ---------------------------------------------------------------- updated_at triggers
do $$
declare t text;
begin
  foreach t in array array['settings','businesses','calls','email_templates','emails','client_services',
                           'projects','tasks','invoices','income','expenses'] loop
    execute format('create trigger %I_updated_at before update on public.%I
                    for each row execute function public.set_updated_at()', t, t);
  end loop;
end $$;

-- ---------------------------------------------------------------- business logic triggers
create or replace function public.stage_label(s text) returns text
language sql immutable set search_path = '' as $$
  select case s
    when 'new_lead' then 'New Lead' when 'researching' then 'Researching'
    when 'ready_to_contact' then 'Ready to Contact' when 'contacted' then 'Contacted'
    when 'follow_up_needed' then 'Follow-Up Needed' when 'interested' then 'Interested'
    when 'negotiating' then 'Negotiating' when 'proposal_sent' then 'Proposal Sent'
    when 'won' then 'Won' when 'lost' then 'Lost' else s end $$;

create or replace function public.businesses_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.stage is distinct from old.stage then
    if tg_op = 'UPDATE' then new.stage_changed_at = now(); end if;
    if new.stage = 'won' and new.won_at is null then new.won_at = coalesce(new.stage_changed_at, now()); end if;
    if new.stage = 'lost' and new.lost_at is null then new.lost_at = coalesce(new.stage_changed_at, now()); end if;
    if new.stage <> 'won' and tg_op = 'UPDATE' then new.won_at = null; end if;
    if new.stage <> 'lost' then new.lost_at = null; end if;
  end if;
  return new;
end $$;
create trigger businesses_before_write before insert or update on public.businesses
  for each row execute function public.businesses_before_write();

create or replace function public.businesses_after_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.stage_history (owner_id, business_id, from_stage, to_stage, changed_at)
      values (new.owner_id, new.id, null, new.stage, new.created_at);
    insert into public.activity_log (owner_id, kind, title, business_id, occurred_at)
      values (new.owner_id, 'lead_created', 'New lead added: ' || new.name, new.id, new.created_at);
  else
    if new.stage is distinct from old.stage then
      insert into public.stage_history (owner_id, business_id, from_stage, to_stage)
        values (new.owner_id, new.id, old.stage, new.stage);
      insert into public.activity_log (owner_id, kind, title, business_id)
        values (new.owner_id, 'stage_changed',
                new.name || ' moved to ' || public.stage_label(new.stage), new.id);
    end if;
    if old.client_status is null and new.client_status is not null then
      insert into public.activity_log (owner_id, kind, title, business_id)
        values (new.owner_id, 'client_converted', new.name || ' became a client', new.id);
    end if;
  end if;
  return null;
end $$;
create trigger businesses_after_write after insert or update on public.businesses
  for each row execute function public.businesses_after_write();

create or replace function public.calls_after_insert() returns trigger
language plpgsql set search_path = '' as $$
declare bname text;
begin
  select name into bname from public.businesses where id = new.business_id;
  insert into public.activity_log (owner_id, kind, title, business_id, occurred_at)
    values (new.owner_id, 'call',
      'Call with ' || coalesce(bname,'business') || ': ' || replace(initcap(replace(new.outcome,'_',' ')),'With','with'),
      new.business_id, new.called_at);
  return null;
end $$;
create trigger calls_after_insert after insert on public.calls
  for each row execute function public.calls_after_insert();

create or replace function public.emails_after_insert() returns trigger
language plpgsql set search_path = '' as $$
declare bname text;
begin
  if new.status = 'draft' then return null; end if;
  select name into bname from public.businesses where id = new.business_id;
  insert into public.activity_log (owner_id, kind, title, business_id, occurred_at)
    values (new.owner_id, 'email',
      case when new.direction = 'sent' then 'Email sent to ' else 'Email received from ' end
        || coalesce(bname, new.counterpart_email, 'contact') || ': ' || new.subject,
      new.business_id, new.sent_at);
  return null;
end $$;
create trigger emails_after_insert after insert on public.emails
  for each row execute function public.emails_after_insert();

create or replace function public.projects_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status in ('completed','delivered') and new.completed_at is null then new.completed_at = now(); end if;
  if new.status not in ('completed','delivered') then new.completed_at = null; end if;
  return new;
end $$;
create trigger projects_before_write before insert or update on public.projects
  for each row execute function public.projects_before_write();

create or replace function public.projects_after_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log (owner_id, kind, title, business_id, project_id, occurred_at)
      values (new.owner_id, 'project_created', 'Project created: ' || new.name, new.business_id, new.id, new.created_at);
  elsif new.status is distinct from old.status then
    insert into public.activity_log (owner_id, kind, title, business_id, project_id)
      values (new.owner_id, 'project_status',
        new.name || ' moved to ' || initcap(replace(new.status,'_',' ')), new.business_id, new.id);
  end if;
  return null;
end $$;
create trigger projects_after_write after insert or update on public.projects
  for each row execute function public.projects_after_write();

create or replace function public.tasks_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'done' and new.completed_at is null then new.completed_at = now(); end if;
  if new.status <> 'done' then new.completed_at = null; end if;
  return new;
end $$;
create trigger tasks_before_write before insert or update on public.tasks
  for each row execute function public.tasks_before_write();

create or replace function public.invoices_after_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log (owner_id, kind, title, business_id, invoice_id, occurred_at)
      values (new.owner_id, 'invoice_created', 'Invoice ' || new.invoice_number || ' created',
              new.business_id, new.id, new.created_at);
  elsif new.status is distinct from old.status then
    insert into public.activity_log (owner_id, kind, title, business_id, invoice_id)
      values (new.owner_id, 'invoice_status',
        'Invoice ' || new.invoice_number || ' marked ' || initcap(new.status), new.business_id, new.id);
  end if;
  return null;
end $$;
create trigger invoices_after_write after insert or update on public.invoices
  for each row execute function public.invoices_after_write();

create or replace function public.income_before_write() returns trigger
language plpgsql set search_path = '' as $$
begin
  -- invoice payments always belong to the invoice's business
  if new.invoice_id is not null then
    select business_id into new.business_id from public.invoices where id = new.invoice_id;
  end if;
  return new;
end $$;
create trigger income_before_write before insert or update on public.income
  for each row execute function public.income_before_write();

create or replace function public.income_after_insert() returns trigger
language plpgsql set search_path = '' as $$
declare bname text; inv text;
begin
  select name into bname from public.businesses where id = new.business_id;
  select invoice_number into inv from public.invoices where id = new.invoice_id;
  insert into public.activity_log (owner_id, kind, title, business_id, invoice_id, amount, occurred_at)
    values (new.owner_id, 'payment',
      'Payment received' || coalesce(' from ' || bname, '') || coalesce(' for ' || inv, ''),
      new.business_id, new.invoice_id, new.amount, new.received_on::timestamptz + interval '12 hours');
  return null;
end $$;
create trigger income_after_insert after insert on public.income
  for each row execute function public.income_after_insert();

-- ---------------------------------------------------------------- invoice totals view
create or replace view public.invoice_summaries with (security_invoker = true) as
select
  i.*,
  coalesce(it.subtotal, 0)::numeric(12,2) as subtotal,
  round(coalesce(it.subtotal, 0) * i.tax_rate / 100, 2)::numeric(12,2) as tax_amount,
  (coalesce(it.subtotal, 0) + round(coalesce(it.subtotal, 0) * i.tax_rate / 100, 2))::numeric(12,2) as total,
  coalesce(p.paid, 0)::numeric(12,2) as amount_paid,
  greatest(coalesce(it.subtotal, 0) + round(coalesce(it.subtotal, 0) * i.tax_rate / 100, 2) - coalesce(p.paid, 0), 0)::numeric(12,2) as balance,
  p.last_payment_on,
  case
    when i.status = 'cancelled' then 'cancelled'
    when i.status = 'draft' then 'draft'
    when coalesce(it.subtotal,0) > 0
         and coalesce(p.paid, 0) >= coalesce(it.subtotal, 0) + round(coalesce(it.subtotal, 0) * i.tax_rate / 100, 2) then 'paid'
    when i.due_date < current_date then 'overdue'
    when coalesce(p.paid, 0) > 0 then 'partially_paid'
    else i.status
  end as effective_status
from public.invoices i
left join (select invoice_id, sum(quantity * unit_price) as subtotal
           from public.invoice_items group by invoice_id) it on it.invoice_id = i.id
left join (select invoice_id, sum(amount) as paid, max(received_on) as last_payment_on
           from public.income where invoice_id is not null group by invoice_id) p on p.invoice_id = i.id;

-- ---------------------------------------------------------------- invoice numbering
create or replace function public.next_invoice_number() returns text
language plpgsql security invoker set search_path = '' as $$
declare prefix text; num integer;
begin
  insert into public.settings (owner_id) values (auth.uid()) on conflict (owner_id) do nothing;
  update public.settings set next_invoice_number = next_invoice_number + 1
    where owner_id = auth.uid()
    returning invoice_prefix, next_invoice_number - 1 into prefix, num;
  return prefix || num::text;
end $$;

-- ---------------------------------------------------------------- Row Level Security
do $$
declare t text;
begin
  foreach t in array array['settings','businesses','stage_history','calls','email_templates','emails',
                           'client_services','projects','project_checklist_items','tasks','invoices',
                           'invoice_items','income','expenses','activity_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "owner can read" on public.%I for select to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('create policy "owner can insert" on public.%I for insert to authenticated with check (owner_id = (select auth.uid()))', t);
    execute format('create policy "owner can update" on public.%I for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
    execute format('create policy "owner can delete" on public.%I for delete to authenticated using (owner_id = (select auth.uid()))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

revoke all on public.invoice_summaries from anon;
grant select on public.invoice_summaries to authenticated;
revoke execute on function public.next_invoice_number() from anon, public;
grant execute on function public.next_invoice_number() to authenticated;
