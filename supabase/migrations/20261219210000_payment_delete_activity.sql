-- Keep the history honest: when a payment is deleted, log it.
create or replace function public.income_after_delete() returns trigger
language plpgsql set search_path = '' as $$
declare inv text;
begin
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
create trigger income_after_delete after delete on public.income
  for each row execute function public.income_after_delete();
