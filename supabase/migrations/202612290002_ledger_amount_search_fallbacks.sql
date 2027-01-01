-- Former members and attachment-aware queries still use the enriched RPCs.
-- Keep their existing authorization, return types, ordering and cursor semantics.
create or replace function private.get_enriched_ledger_entries(
  target_book_id uuid, date_from date default null, date_to date default null,
  category_filter text default null, installment_group_filter text default null, search_query text default null,
  order_by_column text default 'occurred_on', order_ascending boolean default true,
  page_limit integer default null, page_offset integer default 0,
  page_cursor_created_at timestamptz default null, page_cursor_id uuid default null
) returns table (
  book_id uuid, id uuid, user_id uuid, source_type text, entry_type text, occurred_on date,
  amount numeric, currency text, content text, category text, category_id text,
  installment_group_id text, installment_months integer, installment_order integer, note text,
  metadata jsonb, created_at timestamptz, updated_at timestamptz, author_display_name text,
  target_member_display_name text, author_has_book_access boolean,
  target_member_has_book_access boolean, photo_attachments jsonb
) language plpgsql security definer set search_path = '' as $$
declare
  search_pattern text;
  search_amount numeric;
  target_member_id_pattern constant text := '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$';
begin
  if auth.uid() is null or private.is_book_member(target_book_id) is not true then
    raise exception 'Ledger book is not accessible to the current user.' using errcode='42501';
  end if;
  if order_by_column not in ('created_at', 'occurred_on') then
    raise exception 'Unsupported ledger entry order column.' using errcode='22023';
  end if;
  select text_pattern, amount_value into search_pattern, search_amount
    from private.ledger_search_terms(search_query);
  return query
  with filtered_entries as (
    select e.*, coalesce(e.target_member_id,
      case when (e.metadata ->> 'target_member_id') ~* target_member_id_pattern
        then (e.metadata ->> 'target_member_id')::uuid else e.user_id end
    ) as resolved_target_member_id
    from public.ledger_entries e
    where e.book_id = target_book_id
      and (date_from is null or e.occurred_on >= date_from)
      and (date_to is null or e.occurred_on <= date_to)
      and (category_filter is null or e.category_id = category_filter)
      and (installment_group_filter is null or e.installment_group_id = installment_group_filter)
      and (search_pattern = '' or e.amount = search_amount
        or e.content ilike search_pattern or e.note ilike search_pattern)
      and (page_cursor_created_at is null or page_cursor_id is null or order_by_column <> 'created_at'
        or (order_ascending and (e.created_at, e.id) > (page_cursor_created_at, page_cursor_id))
        or (not order_ascending and (e.created_at, e.id) < (page_cursor_created_at, page_cursor_id)))
  )
  select f.book_id, f.id, f.user_id, f.source_type, f.entry_type, f.occurred_on, f.amount,
    f.currency, f.content, f.category, f.category_id, f.installment_group_id, f.installment_months,
    f.installment_order, f.note, f.metadata, f.created_at, f.updated_at, a.display_name, t.display_name,
    exists (select 1 from public.ledger_book_members m where m.book_id=f.book_id and m.user_id=f.user_id),
    exists (select 1 from public.ledger_book_members m where m.book_id=f.book_id and m.user_id=f.resolved_target_member_id),
    coalesce(entry_attachments.photo_attachments, '[]'::jsonb)
  from filtered_entries f
  left join public.profiles a on a.id=f.user_id
  left join public.profiles t on t.id=f.resolved_target_member_id
  left join lateral (
    select jsonb_agg(
      jsonb_build_object(
        'id', receipt_files.id,
        'content_type', receipt_files.content_type,
        'original_filename', receipt_files.original_filename,
        'storage_bucket', receipt_files.storage_bucket,
        'storage_path', receipt_files.storage_path
      )
      order by attachment_rows.created_at asc, attachment_rows.id asc
    ) as photo_attachments
    from public.ledger_entry_attachments as attachment_rows
    join public.receipt_files as receipt_files
      on receipt_files.id = attachment_rows.receipt_file_id
    where (
      attachment_rows.ledger_entry_id = f.id
      or (
        f.installment_group_id is not null
        and attachment_rows.installment_group_id = f.installment_group_id
      )
    )
  ) as entry_attachments on true
  order by (f.amount = search_amount) desc nulls last,
    case when order_by_column = 'occurred_on' and order_ascending then f.occurred_on end asc,
    case when order_by_column = 'occurred_on' and not order_ascending then f.occurred_on end desc,
    case when order_by_column = 'created_at' and order_ascending then f.created_at end asc,
    case when order_by_column = 'created_at' and not order_ascending then f.created_at end desc,
    case when order_ascending then f.id end asc,
    case when not order_ascending then f.id end desc
  limit case when page_limit is not null then greatest(page_limit, 0) end
  offset greatest(page_offset, 0);
end $$;

create or replace function public.get_enriched_ledger_entries_v2(
  target_book_id uuid, date_from date default null, date_to date default null,
  category_filters text[] default null, installment_group_filter text default null, search_query text default null,
  order_by_column text default 'occurred_on', order_ascending boolean default true,
  page_limit integer default null, page_offset integer default 0,
  page_cursor_created_at timestamptz default null, page_cursor_id uuid default null
) returns table (
  book_id uuid, id uuid, user_id uuid, source_type text, entry_type text, occurred_on date,
  amount numeric, currency text, content text, category text, category_id text,
  installment_group_id text, installment_months integer, installment_order integer, note text,
  metadata jsonb, created_at timestamptz, updated_at timestamptz, author_display_name text,
  target_member_display_name text, author_has_book_access boolean,
  target_member_has_book_access boolean, photo_attachments jsonb
) language plpgsql security invoker set search_path = '' as $$
declare
  categories text[] := (
    select coalesce(array_agg(distinct trim(c)), array[null::text])
    from unnest(category_filters) as selected(c) where nullif(trim(c), '') is not null
  );
  per_category_limit integer := case when page_limit is not null
    then greatest(page_limit, 0) + greatest(page_offset, 0) end;
  search_amount numeric;
begin
  select amount_value into search_amount from private.ledger_search_terms(search_query);
  return query
  select r.* from unnest(categories) as selected(c)
  cross join lateral private.get_enriched_ledger_entries(
    target_book_id, date_from, date_to, selected.c, installment_group_filter, search_query,
    order_by_column, order_ascending, per_category_limit, 0, page_cursor_created_at, page_cursor_id
  ) as r
  order by (r.amount = search_amount) desc nulls last,
    case when order_by_column = 'occurred_on' and order_ascending then r.occurred_on end asc,
    case when order_by_column = 'occurred_on' and not order_ascending then r.occurred_on end desc,
    case when order_by_column = 'created_at' and order_ascending then r.created_at end asc,
    case when order_by_column = 'created_at' and not order_ascending then r.created_at end desc,
    case when order_ascending then r.id end asc,
    case when not order_ascending then r.id end desc
  limit case when page_limit is not null then greatest(page_limit, 0) end
  offset greatest(page_offset, 0);
end $$;

-- The original search-only endpoint sorts ascending and returns no rows for a blank search.
create or replace function private.search_ledger_entries_page(
  target_book_id uuid, search_query text, category_filter text default null,
  page_limit integer default 31, page_offset integer default 0
) returns table (
  book_id uuid, id uuid, user_id uuid, source_type text, entry_type text, occurred_on date,
  amount numeric, currency text, content text, category text, category_id text,
  installment_group_id text, installment_months integer, installment_order integer, note text,
  metadata jsonb, created_at timestamptz, updated_at timestamptz
) language plpgsql security invoker set search_path = '' as $$
begin
  if nullif(btrim(search_query), '') is null then return; end if;
  return query
  select r.book_id, r.id, r.user_id, r.source_type, r.entry_type, r.occurred_on, r.amount,
    r.currency, r.content, r.category, r.category_id, r.installment_group_id, r.installment_months,
    r.installment_order, r.note, r.metadata, r.created_at, r.updated_at
  from private.get_enriched_ledger_entries(
    target_book_id, null, null, category_filter, null, search_query,
    'created_at', true, greatest(page_limit, 0), page_offset
  ) as r;
end $$;
