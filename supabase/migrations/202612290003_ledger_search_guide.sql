-- Only update the unmodified default. Keep independently edited, preview and platform-specific guides.
update public.app_guides
set title = '단어나 금액으로 찾아요',
    body = '‘점심’은 내용과 메모에서 찾아요. ‘12000’은 금액도 함께 찾고, ‘12,000원’은 금액이 정확히 일치하는 내역만 보여줘요.'
where environment = 'production' and platform = 'all'
  and kind = 'tutorial' and section = 'all-entries' and item_key = 'search'
  and title = '기억나는 단어로 찾아요'
  and body = '검색창에 ‘점심’처럼 기록할 때 쓴 단어를 입력하면 관련 내역만 모아 볼 수 있어요.';
