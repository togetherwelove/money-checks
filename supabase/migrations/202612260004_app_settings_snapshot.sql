-- Realtime carries opaque revision IDs only. Deactivating, deleting or moving a row also invalidates it.
create table public.app_settings_revision (
  environment text primary key check (environment in ('production','preview')),
  revision uuid not null default gen_random_uuid(),
  guides_revision uuid not null default gen_random_uuid()
);
insert into public.app_settings_revision (environment) values ('production'), ('preview');
alter table public.app_settings_revision enable row level security;
revoke all on public.app_settings_revision from public, anon, authenticated;
grant select on public.app_settings_revision to anon, authenticated;
create policy "Read settings revision" on public.app_settings_revision
  for select to anon, authenticated using (true);

create or replace function public.invalidate_app_settings()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.app_settings_revision
  set revision = gen_random_uuid(),
      guides_revision = case when tg_table_name = 'app_guides' then gen_random_uuid() else guides_revision end
  where environment in (
    case when tg_op <> 'INSERT' then old.environment end,
    case when tg_op <> 'DELETE' then new.environment end
  );
  return null;
end;
$$;
revoke all on function public.invalidate_app_settings() from public, anon, authenticated;

create trigger changed_promotions after insert or update or delete on public.app_promotions
  for each row execute function public.invalidate_app_settings();
create trigger changed_ads after insert or update or delete on public.app_ad_settings
  for each row execute function public.invalidate_app_settings();
create trigger changed_guides after insert or update or delete on public.app_guides
  for each row execute function public.invalidate_app_settings();

do $$
begin
  if exists (select from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.app_settings_revision;
  end if;
end;
$$;

-- Only display data is returned. No account, billing, URL, callback or executable fields.
create function public.get_app_operations(
  p_environment text, p_platform text, p_version text, p_guides_revision uuid default null
) returns jsonb language sql stable security definer set search_path = '' as $$
with versions as (
  select regexp_match(p_version,'^([0-9]{1,6})[.]([0-9]{1,6})[.]([0-9]{1,6})$')::int[] as installed
  where p_platform in ('ios','android')
), eligible as (
  select p.* from public.app_promotions p cross join versions
  where p.environment = p_environment and p.platform in ('all',p_platform) and p.enabled
    and (p.min_version is null or installed >= string_to_array(p.min_version,'.')::int[])
    and (p.max_version is null or installed <= string_to_array(p.max_version,'.')::int[])
    and (p.latest_version is null or installed < string_to_array(p.latest_version,'.')::int[])
    and (p.ends_at is null or now() < p.ends_at)
), campaigns as (
  select placement, campaign_id, enabled, audience, priority, frequency, max_views,
         hide_if_connected, starts_at, ends_at, title, description, example, path, latest_version,
         (platform = p_platform) as exact_platform, id
  from eligible where starts_at is null or starts_at <= now()
), ads as (
  select distinct on (placement) placement, enabled, cooldown_seconds, entry_interval
  from public.app_ad_settings where environment = p_environment and platform in ('all',p_platform)
  order by placement, (platform = p_platform) desc
), guides as (
  select distinct on (kind,section,item_key) kind, section, item_key, position, enabled,
         case when enabled then title end title, case when enabled then body end body
  from public.app_guides where environment = p_environment and platform in ('all',p_platform)
  order by kind, section, item_key, (platform = p_platform) desc
)
select jsonb_build_object(
  'revision', r.revision,
  'guides_revision', r.guides_revision,
  'server_time', now(),
  'next_change', (select min(boundary) from eligible,
    lateral unnest(array[starts_at,ends_at]) boundary where boundary > now()),
  'campaigns', coalesce((select jsonb_agg(to_jsonb(c) - 'id' - 'exact_platform'
     order by priority desc, exact_platform desc, (audience <> 'all') desc, starts_at desc nulls last, id)
     from campaigns c), '[]'::jsonb),
  'ads', coalesce((select jsonb_agg(a) from ads a), '[]'::jsonb),
  'guides', case when p_guides_revision is distinct from r.guides_revision then
     coalesce((select jsonb_agg(g order by position, section, item_key) from guides g), '[]'::jsonb) end
)
from public.app_settings_revision r cross join versions
where r.environment = p_environment and installed is not null;
$$;
revoke all on function public.get_app_operations(text,text,text,uuid) from public, anon, authenticated;
grant execute on function public.get_app_operations(text,text,text,uuid) to anon, authenticated;
notify pgrst, 'reload schema';
