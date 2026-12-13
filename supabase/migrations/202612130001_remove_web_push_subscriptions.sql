-- Keep the applied creation migration intact. Only the retired browser subscriptions are removed.
do $$
declare
  approved_subscription_count constant integer := 1;
begin
  if to_regclass('public.web_push_subscriptions') is null then
    return;
  end if;

  lock table public.web_push_subscriptions in access exclusive mode;
  if (select count(*) from public.web_push_subscriptions) > approved_subscription_count then
    raise exception 'Browser subscriptions changed. Review before retiring the table.';
  end if;

  drop table public.web_push_subscriptions restrict;
end;
$$;
