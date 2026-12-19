-- Removing sample data should not leave "payment removed" entries in the activity feed.
create or replace function public.income_after_delete() returns trigger
language plpgsql set search_path = '' as $$
declare inv text;
begin
  if old.is_sample then return null; end if;
  select invoice_number into inv from public.invoices where id = old.invoice_id;
  insert into public.activity_log (owner_id, kind, title, business_id, invoice_id)
    select old.owner_id, 'payment_removed',
      'Payment of ' || old.amount::text || ' removed' || coalesce(' from ' || inv, ''),
      case when exists (select 1 from public.businesses b where b.id = old.business_id) then old.business_id end,
      case when exists (select 1 from public.invoices i where i.id = old.invoice_id) then old.invoice_id end
    -- skip when the parent business/invoice is being deleted (cascade)
    where old.invoice_id is null or exists (select 1 from public.invoices i where i.id = old.invoice_id);
  return null;
end $$;

-- A sample payment with no business or invoice would leave an orphan feed entry
-- after "Remove sample data" (nothing cascades to it), so don't log those.
create or replace function public.income_after_insert() returns trigger
language plpgsql set search_path = '' as $$
declare bname text; inv text;
begin
  if new.is_sample and new.business_id is null and new.invoice_id is null then return null; end if;
  select name into bname from public.businesses where id = new.business_id;
  select invoice_number into inv from public.invoices where id = new.invoice_id;
  insert into public.activity_log (owner_id, kind, title, business_id, invoice_id, amount, occurred_at)
    values (new.owner_id, 'payment',
      'Payment received' || coalesce(' from ' || bname, '') || coalesce(' for ' || inv, ''),
      new.business_id, new.invoice_id, new.amount, new.received_on::timestamptz + interval '12 hours');
  return null;
end $$;
