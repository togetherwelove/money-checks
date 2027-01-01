-- Retire the original launch announcement only. Keep the campaign and opt-out keys intact.
update public.app_promotions
set enabled = false
where environment = 'production'
  and placement = 'launch_popup'
  and campaign_id = 'chatgpt-plugin'
  and enabled;
