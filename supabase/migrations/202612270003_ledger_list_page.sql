-- Filter before paging. Revalidate long lists without sending unchanged bodies, notes or photos.
create function private.get_ledger_list_page(
  p_book_id uuid, p_date_from date, p_date_to date, p_category_ids text[], p_search text,
  p_entry_type text, p_member_ids uuid[], p_include_deleted boolean, p_ascending boolean,
  p_cursor_time timestamptz, p_cursor_id uuid, p_offset integer, p_limit integer, p_known jsonb
) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  max_page_size constant integer := 2000;
  term text := trim(coalesce(p_search,''));
  digits text := regexp_replace(term, '[^0-9]', '', 'g');
begin
  if auth.uid() is null or private.is_book_member(p_book_id) is not true then
    raise exception 'Book unavailable' using errcode = '42501';
  end if;
  if p_limit is null or p_limit not between 1 and max_page_size then
    raise exception 'Invalid list page size' using errcode = '22023';
  end if;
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
        and (term = '' or e.content ilike '%' || term || '%' or e.note ilike '%' || term || '%'
          or (digits <> '' and regexp_replace(e.amount::text,'[^0-9]','','g') like '%' || digits || '%'))
        and (p_cursor_time is null or p_cursor_id is null
          or (p_ascending and (e.created_at,e.id) > (p_cursor_time,p_cursor_id))
          or (not p_ascending and (e.created_at,e.id) < (p_cursor_time,p_cursor_id)))
      window page_order as (order by
          case when digits <> '' then nullif(strpos(regexp_replace(e.amount::text,'[^0-9]','','g'),digits),0) end asc nulls last,
          case when p_ascending then e.created_at end asc, case when p_ascending then e.id end asc,
          case when not p_ascending then e.created_at end desc, case when not p_ascending then e.id end desc)
      -- Order by the indexed columns directly so LIMIT can stop before numbering the whole book.
      order by
          case when digits <> '' then nullif(strpos(regexp_replace(e.amount::text,'[^0-9]','','g'),digits),0) end asc nulls last,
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

create function public.get_ledger_list_page(
  p_book_id uuid, p_date_from date, p_date_to date, p_category_ids text[], p_search text,
  p_entry_type text, p_member_ids uuid[], p_include_deleted boolean, p_ascending boolean,
  p_cursor_time timestamptz, p_cursor_id uuid, p_offset integer, p_limit integer, p_known jsonb
) returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.get_ledger_list_page(p_book_id,p_date_from,p_date_to,p_category_ids,p_search,p_entry_type,
    p_member_ids,p_include_deleted,p_ascending,p_cursor_time,p_cursor_id,p_offset,p_limit,p_known);
$$;
revoke all on function private.get_ledger_list_page(uuid, date, date, text[], text, text, uuid[], boolean, boolean, timestamptz, uuid, integer, integer, jsonb),
  public.get_ledger_list_page(uuid, date, date, text[], text, text, uuid[], boolean, boolean, timestamptz, uuid, integer, integer, jsonb) from public, anon;
grant execute on function private.get_ledger_list_page(uuid, date, date, text[], text, text, uuid[], boolean, boolean, timestamptz, uuid, integer, integer, jsonb),
  public.get_ledger_list_page(uuid, date, date, text[], text, text, uuid[], boolean, boolean, timestamptz, uuid, integer, integer, jsonb) to authenticated;
