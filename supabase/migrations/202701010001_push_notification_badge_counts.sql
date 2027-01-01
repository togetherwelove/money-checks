-- The push worker has no auth.uid(). Match get_notification_badge_state()
-- for the selected recipients without exposing other users' totals to clients.
create view public.push_notification_badge_counts
with (security_invoker = true) as
select
  members.user_id,
  sum(case
    when states.scope = 'ledger-entries' then (
      select count(*)
      from public.ledger_entries as entries
      where entries.book_id = members.book_id
        and entries.user_id is distinct from members.user_id
        and entries.created_at > states.last_read_at
        and not exists (
          select 1 from public.entry_notification_reads as reads
          where reads.user_id = members.user_id and reads.entry_id = entries.id
        )
    )
    when states.scope = 'join-requests' and members.role = 'owner' then (
      select count(*)
      from public.ledger_book_join_requests as requests
      where requests.book_id = members.book_id
        and requests.status = 'pending'
        and requests.created_at > states.last_read_at
    )
    else 0
  end)::bigint as unread_count
from public.ledger_book_members as members
left join public.notification_badge_read_states as states
  on states.user_id = members.user_id and states.book_id = members.book_id
group by members.user_id;

revoke all on public.push_notification_badge_counts from public, anon, authenticated, service_role;
grant select on public.push_notification_badge_counts to service_role;
