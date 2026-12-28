-- The all-period chart needs totals and display labels, never contents, notes or files.
-- Return one aggregate so PostgREST's row limit cannot truncate the period.
create function private.get_ledger_breakdown(p_book uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if auth.uid() is null or private.is_book_member(p_book) is not true then
    raise exception 'Book unavailable' using errcode = '42501';
  end if;
  return (
    with amounts as (
      select e.entry_type as type, e.category_id as "categoryId", e.category,
        coalesce(e.target_member_id, e.user_id) as "targetMemberId",
        max(e.occurred_on) as date, sum(e.amount) as amount
      from public.ledger_entries e
      where e.book_id = p_book
      group by e.entry_type, e.category_id, e.category, coalesce(e.target_member_id, e.user_id)
    ), labeled as (
      select a.*, p.display_name as "targetMemberName"
      from amounts a left join public.profiles p on p.id = a."targetMemberId"
    )
    select coalesce(jsonb_agg(l order by l.date, l."categoryId", l.category, l."targetMemberId"), '[]')
    from labeled l
  );
end $$;

create function public.get_ledger_breakdown(p_book uuid)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.get_ledger_breakdown(p_book);
$$;
revoke all on function private.get_ledger_breakdown(uuid), public.get_ledger_breakdown(uuid) from public, anon;
grant execute on function private.get_ledger_breakdown(uuid), public.get_ledger_breakdown(uuid) to authenticated;
