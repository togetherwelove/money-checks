-- Keep the existing GIN indexes for content and notes. No amount-to-text conversion per row.
create index if not exists ledger_entries_book_amount_idx
  on public.ledger_entries (book_id, amount);

-- Parse once per request. Empty pattern means no search; null means amount only.
-- Plain numbers also find literal text (e.g. order numbers). A currency marker
-- or grouped amount is explicit. Limit precision before converting untrusted input.
create or replace function private.ledger_search_terms(
  raw_query text, out text_pattern text, out amount_value numeric
) language plpgsql immutable parallel safe security invoker set search_path = '' as $$
declare
  term text := btrim(coalesce(raw_query, ''));
begin
  text_pattern := case when term = '' then '' else '%' || term || '%' end;
  if term ~ '^([₩￦][[:space:]]*)?([0-9]{1,10}|[0-9]{1,3}(,[0-9]{3}){1,3})([.][0-9]{1,2})?([[:space:]]*원)?$' then
    amount_value := regexp_replace(term, '[^0-9.]', '', 'g')::numeric;
    if term ~ '[₩￦,원]' then text_pattern := null; end if;
  end if;
end $$;

revoke all on function private.ledger_search_terms(text) from public, anon;
grant execute on function private.ledger_search_terms(text) to authenticated;

-- Filter before paging. Revalidate long lists without sending unchanged bodies, notes or photos.
create or replace function private.get_ledger_list_page(
  p_book_id uuid, p_date_from date, p_date_to date, p_category_ids text[], p_search text,
  p_entry_type text, p_member_ids uuid[], p_include_deleted boolean, p_ascending boolean,
  p_cursor_time timestamptz, p_cursor_id uuid, p_offset integer, p_limit integer, p_known jsonb
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  max_page_size constant integer := 2000;
  search_pattern text;
  search_amount numeric;
begin
  if auth.uid() is null or private.is_book_member(p_book_id) is not true then
    raise exception 'Book unavailable' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and max_page_size then
    raise exception 'Invalid list page size' using errcode = '22023';
  end if;
  select text_pattern, amount_value into search_pattern, search_amount
    from private.ledger_search_terms(p_search);
  return (
    with page as (
      select e.book_id, e.id, e.user_id, e.source_type, e.entry_type, e.occurred_on, e.amount,
        e.currency, e.content, e.category, e.category_id, e.installment_group_id,
        e.installment_months, e.installment_order, e.note, e.metadata, e.created_at, e.updated_at,
        e.target_member_id, row_number() over page_order as position
      from public.ledger_entries e
      where e.book_id = p_book_id
        and (p_date_from is null or e.occurred_on >= p_date_from)
        and (p_date_to is null or e.occurred_on <= p_date_to)
        and (p_entry_type is null or e.entry_type = p_entry_type)
        and (p_category_ids is null or e.category_id = any(p_category_ids))
        and (p_member_ids is null or e.target_member_id = any(p_member_ids)
          or (p_include_deleted and e.target_member_id is null and e.user_id is null))
        and (search_pattern = '' or e.amount = search_amount
          or e.content ilike search_pattern or e.note ilike search_pattern)
        and (p_cursor_time is null or p_cursor_id is null
          or (p_ascending and (e.created_at,e.id) > (p_cursor_time,p_cursor_id))
          or (not p_ascending and (e.created_at,e.id) < (p_cursor_time,p_cursor_id)))
      window page_order as (order by
          (e.amount = search_amount) desc nulls last,
          case when p_ascending then e.created_at end asc, case when p_ascending then e.id end asc,
          case when not p_ascending then e.created_at end desc, case when not p_ascending then e.id end desc)
      -- Order by the indexed columns directly so LIMIT can stop before numbering the whole book.
      order by
          (e.amount = search_amount) desc nulls last,
          case when p_ascending then e.created_at end asc, case when p_ascending then e.id end asc,
          case when not p_ascending then e.created_at end desc, case when not p_ascending then e.id end desc
      limit p_limit offset greatest(p_offset,0)
    ), details as (
      select p.*, a.display_name as author_display_name, t.display_name as target_member_display_name,
        am.user_id is not null as author_has_book_access, tm.user_id is not null as target_member_has_book_access
      from page p
      left join public.profiles a on a.id=p.user_id
      left join public.profiles t on t.id=p.target_member_id
      left join public.ledger_book_members am on am.book_id=p.book_id and am.user_id=p.user_id
      left join public.ledger_book_members tm on tm.book_id=p.book_id and tm.user_id=p.target_member_id
    ), versioned as (
      -- Profile changes do not advance ledger_entries.updated_at. Include both labels and roles.
      select d.*, md5(jsonb_build_array(d.updated_at, d.author_display_name, d.target_member_display_name,
        d.author_has_book_access, d.target_member_has_book_access)::text) as revision
      from details d
    )
    select coalesce(jsonb_agg(case when v.updated_at is not null and p_known->>v.id::text = v.revision
      then to_jsonb(v.id) else to_jsonb(v)-'position' end order by v.position), '[]'::jsonb)
    from versioned v
  );
end $$;

-- Use the same explicit membership check as the list before touching the search indexes.
-- Return only candidate IDs; the public aggregate still applies RLS to every matching row.
create or replace function private.ledger_search_ids(
  p_book_id uuid, search_pattern text, search_amount numeric
) returns uuid[] language plpgsql stable security definer set search_path = '' as $$
declare
  -- Bound memory to one normal list page. Broad queries fall back to the direct RLS scan.
  max_candidates constant integer := 2000;
  ids uuid[];
begin
  if auth.uid() is null or private.is_book_member(p_book_id) is not true then
    return array[]::uuid[];
  end if;
  ids := array(
    select e.id from public.ledger_entries e
    where e.book_id = p_book_id
      and (e.amount = search_amount or e.content ilike search_pattern or e.note ilike search_pattern)
    limit max_candidates + 1
  );
  if cardinality(ids) > max_candidates then return null; end if;
  return ids;
end $$;

revoke all on function private.ledger_search_ids(uuid, text, numeric) from public, anon;
grant execute on function private.ledger_search_ids(uuid, text, numeric) to authenticated;

-- Keep the aggregate under the caller's row-level access policies.
create or replace function public.get_filtered_ledger_totals(
  p_book_id uuid, p_default_currency text, p_date_from date default null, p_date_to date default null,
  p_category_ids text[] default null, p_search text default null, p_entry_type text default null,
  p_member_ids uuid[] default null
) returns table (currency text, expense numeric, income numeric)
language plpgsql stable security invoker set search_path = '' as $$
declare
  search_pattern text;
  search_amount numeric;
  categories text[];
  matching_ids uuid[];
begin
  select text_pattern, amount_value into search_pattern, search_amount
    from private.ledger_search_terms(p_search);
  if search_amount is not null then
    matching_ids := private.ledger_search_ids(p_book_id, search_pattern, search_amount);
  end if;
  select array_agg(distinct trim(id)) into categories
    from unnest(p_category_ids) as category(id) where nullif(trim(id), '') is not null;
  return query
  select coalesce(nullif(e.currency, ''), p_default_currency),
    coalesce(sum(e.amount) filter (where e.entry_type = 'expense'), 0),
    coalesce(sum(e.amount) filter (where e.entry_type = 'income'), 0)
  from public.ledger_entries as e
  where e.book_id = p_book_id
    and (p_date_from is null or e.occurred_on >= p_date_from)
    and (p_date_to is null or e.occurred_on <= p_date_to)
    and (p_entry_type is null or e.entry_type = p_entry_type)
    and (categories is null or e.category_id = any(categories))
    and (p_member_ids is null or e.target_member_id = any(p_member_ids))
    and (matching_ids is null or e.id = any(matching_ids))
    and (matching_ids is not null or search_pattern = '' or e.amount = search_amount
      or e.content ilike search_pattern or e.note ilike search_pattern)
  group by 1
  order by max(e.created_at) desc, 1;
end $$;
