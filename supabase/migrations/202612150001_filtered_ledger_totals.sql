-- Keep the caller's existing ledger_entries RLS policies. Return only currency totals,
-- without materializing paged entries, profile lookups or receipt JSON.
create or replace function public.get_filtered_ledger_totals(
  p_book_id uuid,
  p_default_currency text,
  p_date_from date default null,
  p_date_to date default null,
  p_category_ids text[] default null,
  p_search text default null,
  p_entry_type text default null,
  p_member_ids uuid[] default null
)
returns table (currency text, expense numeric, income numeric)
language sql stable security invoker
set search_path = ''
as $$
  with filters as (
    select
      trim(coalesce(p_search, '')) as term,
      regexp_replace(coalesce(p_search, ''), '[^0-9]', '', 'g') as digits,
      (select array_agg(distinct trim(id))
         from unnest(p_category_ids) as category(id)
        where nullif(trim(id), '') is not null) as categories
  )
  select
    coalesce(nullif(e.currency, ''), p_default_currency) as currency,
    coalesce(sum(e.amount) filter (where e.entry_type = 'expense'), 0) as expense,
    coalesce(sum(e.amount) filter (where e.entry_type = 'income'), 0) as income
  from public.ledger_entries as e
  cross join filters as f
  where e.book_id = p_book_id
    and (p_date_from is null or e.occurred_on >= p_date_from)
    and (p_date_to is null or e.occurred_on <= p_date_to)
    and (p_entry_type is null or e.entry_type = p_entry_type)
    and (f.categories is null or e.category_id = any(f.categories))
    and (p_member_ids is null or e.target_member_id = any(p_member_ids))
    and (
      f.term = ''
      or e.content ilike '%' || f.term || '%'
      or e.note ilike '%' || f.term || '%'
      or (f.digits <> '' and regexp_replace(e.amount::text, '[^0-9]', '', 'g')
        like '%' || f.digits || '%')
    )
  group by 1
  order by max(e.created_at) desc, 1;
$$;

revoke all on function public.get_filtered_ledger_totals(uuid, text, date, date, text[], text, text, uuid[])
  from public, anon;
grant execute on function public.get_filtered_ledger_totals(uuid, text, date, date, text[], text, text, uuid[])
  to authenticated;
