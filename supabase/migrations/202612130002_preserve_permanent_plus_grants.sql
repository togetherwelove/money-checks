-- Provision a grant and set the matching profile to Plus in the same transaction.
-- Keep account identifiers out of migrations. Deleting a profile removes its grant.
create table private.permanent_plus_grants (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  granted_at timestamptz not null default now()
);

alter table private.permanent_plus_grants enable row level security;
revoke all on private.permanent_plus_grants from public, anon, authenticated, service_role;

create function private.retain_permanent_plus()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (select 1 from private.permanent_plus_grants where user_id = new.id) then
    new.subscription_tier := 'plus';
  end if;
  return new;
end;
$$;

revoke all on function private.retain_permanent_plus() from public, anon, authenticated, service_role;

create trigger retain_permanent_plus
before update of subscription_tier on public.profiles
for each row
when (old.subscription_tier = 'plus' and new.subscription_tier = 'free')
execute function private.retain_permanent_plus();
