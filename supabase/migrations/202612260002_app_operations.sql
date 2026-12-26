-- Keep the existing public copy and its opt-out keys while allowing overlapping campaigns.
alter table public.app_promotions
  drop constraint app_promotions_pkey,
  drop constraint app_promotions_placement_check,
  drop constraint promotion_popup_fields,
  add column id uuid primary key default gen_random_uuid(),
  add column environment text not null default 'production' check (environment in ('production','preview')),
  add column platform text not null default 'all' check (platform in ('all','ios','android')),
  add column audience text not null default 'all' check (audience in ('all','guest','free','plus')),
  add column hide_if_connected boolean not null default false,
  add column priority smallint not null default 0,
  add column frequency text not null default 'always' check (frequency in ('always','daily','once')),
  add column max_views integer check (max_views > 0),
  add column min_version text,
  add column max_version text,
  add column latest_version text,
  add constraint promotion_placement check (placement in (
    'launch_popup','menu_banner','plus_intro','plus_no_ads','plus_books','plus_members',
    'plus_chatgpt','service_notice','update_prompt'
  )),
  add constraint promotion_versions check (
    min_version ~ '^[0-9]{1,6}([.][0-9]{1,6}){2}$'
    and max_version ~ '^[0-9]{1,6}([.][0-9]{1,6}){2}$'
    and latest_version ~ '^[0-9]{1,6}([.][0-9]{1,6}){2}$'
    and string_to_array(min_version, '.')::int[] <= string_to_array(max_version, '.')::int[]
  ),
  add constraint promotion_update_target check ((placement = 'update_prompt') = (latest_version is not null));

update public.app_promotions set campaign_id = placement where campaign_id is null;
update public.app_promotions set hide_if_connected = true
  where placement = 'launch_popup' and campaign_id = 'chatgpt-plugin';
alter table public.app_promotions
  alter column campaign_id set default gen_random_uuid()::text,
  alter column campaign_id set not null,
  alter column environment set default 'preview',
  add constraint valid_campaign_id check (campaign_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$');

insert into public.app_promotions (environment, placement, title, description, latest_version) values
  ('production','service_notice','서비스 안내','안내 내용을 입력한 후 노출해 주세요.',null),
  ('production','update_prompt','새 버전이 있어요','스토어에서 최신 알뜰을 만나보세요.','1.2.9');

insert into public.app_promotions (
  environment, placement, title, description, enabled, campaign_id, example, path,
  starts_at, ends_at, hide_if_connected, latest_version
) select 'preview', placement, title, description, enabled, campaign_id, example, path,
         starts_at, ends_at, hide_if_connected, latest_version
  from public.app_promotions where environment = 'production';

comment on table public.app_promotions is '시작 팝업·메뉴·구독·공지·업데이트 권고. 우선순위가 높은 행부터 노출합니다. 새 행은 preview에서 시작합니다.';
comment on column public.app_promotions.campaign_id is '다시 보지 않기와 노출 횟수의 기준. 문구 수정 시 유지하고 새 캠페인일 때만 변경하세요.';
comment on column public.app_promotions.latest_version is '업데이트 권고용 실제 스토어 버전. 이 버전보다 낮을 때만 안내합니다.';
comment on column public.app_promotions.frequency is 'always, daily(기기당 하루 한 번), once(기기당 한 번). 시작 팝업은 앱 실행당 최대 한 번입니다.';

create table public.app_ad_settings (
  environment text not null default 'preview' check (environment in ('preview','production')),
  platform text not null default 'all' check (platform in ('all','ios','android')),
  placement text not null check (placement in (
    'calendar-banner','chart-banner','entries-native','annual-report-download',
    'daily-first-entry-save','join-request-send','share-code-copy'
  )),
  enabled boolean not null default false,
  cooldown_seconds integer not null default 0 check (cooldown_seconds between 0 and 31536000),
  entry_interval integer not null default 10 check (entry_interval between 2 and 10000),
  primary key (environment,platform,placement)
);
comment on table public.app_ad_settings is '무료 사용자만 대상. 플랫폼별 행이 all보다 우선합니다. 설정이 없으면 광고를 건너뜁니다.';
comment on column public.app_ad_settings.entry_interval is '전체 내역의 네이티브 광고 사이에 표시할 내역 수입니다.';
comment on column public.app_ad_settings.cooldown_seconds is '전면광고와 배너 재진입 사이 최소 초. 첫 저장 광고는 하루 1회 상한을 유지합니다.';
insert into public.app_ad_settings (environment,placement,enabled)
  select env, slot, true from unnest(array['preview','production']) env
  cross join unnest(array['calendar-banner','chart-banner','entries-native','annual-report-download',
    'daily-first-entry-save','join-request-send','share-code-copy']) slot;

create table public.app_guides (
  environment text not null default 'preview' check (environment in ('preview','production')),
  platform text not null default 'all' check (platform in ('all','ios','android')),
  kind text not null check (kind in ('faq','chatgpt','tutorial')),
  section text not null check (section ~ '^[a-zA-Z0-9_-]{1,64}$'),
  item_key text not null check (item_key ~ '^[a-zA-Z0-9_-]{1,64}$'),
  position integer not null default 0,
  enabled boolean not null default true,
  title text check (char_length(title) between 1 and 140),
  body text not null check (body ~ '[^[:space:]]' and char_length(body) <= 2000),
  primary key (environment,platform,kind,section,item_key),
  check (kind <> 'faq' or (title is not null and title ~ '[^[:space:]]')),
  check (kind <> 'chatgpt' or section in ('step','help','check','query','entry','hint','verify','status')),
  check (kind <> 'chatgpt' or section <> 'status' or item_key in ('free','checking','disconnected','reconnect','error'))
);
comment on table public.app_guides is 'FAQ·ChatGPT 안내·튜토리얼. position 오름차순. 튜토리얼은 앱에 등록된 화면과 대상만 허용합니다.';

-- Clients read an active, version-specific snapshot only. No direct access to drafts or edits.
drop policy "Read current public promotions" on public.app_promotions;
alter table public.app_ad_settings enable row level security;
alter table public.app_guides enable row level security;
revoke all on public.app_promotions, public.app_ad_settings, public.app_guides from public, anon, authenticated;
