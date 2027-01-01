-- Preserve independently edited answers, platform overrides and preview content.
insert into public.app_guides (environment, platform, kind, section, item_key, position, title, body)
values (
  'production', 'all', 'faq', 'troubleshooting', 'password-reset', 155,
  '비밀번호를 어떻게 재설정하나요?',
  '‘이메일로 로그인’에서 ‘비밀번호를 잊으셨나요?’를 누르고 가입한 이메일로 재설정 메일을 요청하세요. 회원가입 때 쓰는 8자리 코드는 필요 없어요.' || E'\n\n' ||
  '5분 안에 메일의 ‘비밀번호 재설정하기’를 눌러 앱에서 새 비밀번호를 설정하고 다시 로그인하세요. 앱이 열리지 않으면 웹에서 계속할 수 있어요.' || E'\n\n' ||
  '링크는 한 번만 사용할 수 있어요. 만료됐거나 이미 사용했다면 새 메일을 요청해 주세요.'
)
on conflict (environment, platform, kind, section, item_key) do nothing;
