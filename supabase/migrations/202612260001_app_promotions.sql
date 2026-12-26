-- Public display copy only. One editable row per placement in the Supabase Table Editor.
create table public.app_promotions (
  placement text primary key check (placement in (
    'launch_popup', 'menu_banner', 'plus_intro',
    'plus_no_ads', 'plus_books', 'plus_members', 'plus_chatgpt'
  )),
  enabled boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  title text not null check (title ~ '[^[:space:]]' and char_length(title) <= 80),
  description text not null check (description ~ '[^[:space:]]' and char_length(description) <= 240),
  campaign_id text,
  example text check (char_length(example) <= 140),
  path text check (char_length(path) <= 140),
  constraint promotion_window check (starts_at < ends_at),
  constraint promotion_popup_fields check (
    (placement = 'launch_popup' and campaign_id is not null
      and campaign_id ~ '^[a-z0-9][a-z0-9_-]{0,63}$')
    or (placement <> 'launch_popup' and campaign_id is null and example is null and path is null)
  )
);

comment on table public.app_promotions is '알뜰 1.2.10부터 사용. 공개할 홍보 문구만 입력하세요. 비활성화하면 해당 안내를 숨깁니다.';
comment on column public.app_promotions.campaign_id is '시작 팝업의 다시 보지 않기 기준. 문구 수정 시 유지하고 새 캠페인일 때만 변경하세요.';
comment on column public.app_promotions.starts_at is '노출 시작 시각. 비워 두면 즉시 시작합니다.';
comment on column public.app_promotions.ends_at is '노출 종료 시각. 비워 두면 종료일 없이 표시합니다.';
comment on column public.app_promotions.path is '팝업 하단의 안내 문구입니다. 링크나 코드는 실행되지 않습니다.';

alter table public.app_promotions enable row level security;
revoke all on table public.app_promotions from public, anon, authenticated;
grant select on table public.app_promotions to anon, authenticated;
create policy "Read current public promotions"
  on public.app_promotions for select to anon, authenticated
  using (
    enabled
    and (starts_at is null or starts_at <= now())
    and (ends_at is null or now() < ends_at)
  );

insert into public.app_promotions
  (placement, enabled, title, description, campaign_id, example, path)
values (
  'launch_popup', true, E'ChatGPT에 알뜰 가계부\n플러그인이 생겼어요',
  E'알뜰 plus 회원은 채팅으로\n내역을 기록하고 조회할 수 있어요.',
  'chatgpt-plugin', '이번 달 총지출을 알려 줘.', '메뉴 → 계정 관리 → ChatGPT 연결'
);

insert into public.app_promotions (placement, enabled, title, description) values
  ('menu_banner', true, 'ChatGPT로 쓰는 가계부', '대화로 내역을 기록하고 월별 합계를 확인하세요.'),
  ('plus_intro', true, E'기록은 가볍게,\n함께하는 범위는 넓게.', '광고 없이 쓰고, 가계부를 나누고, 소중한 사람들과 함께 기록하세요.'),
  ('plus_no_ads', true, '광고 없이 더 편하게', '앱의 광고를 제거해 나의 기록에 집중할 수 있어요.'),
  ('plus_books', true, '나눠서 관리하는 가계부', '일상과 여행, 개인과 공동 기록을 나눠 보세요.'),
  ('plus_members', true, '함께 쓰는 우리의 기록', '가계부마다 최대 5명까지 함께 기록할 수 있어요.'),
  ('plus_chatgpt', true, '대화로 기록하는 가계부', 'ChatGPT에 알뜰을 연결해 수입과 지출을 기록하고, 기간별 합계를 확인하세요.');
