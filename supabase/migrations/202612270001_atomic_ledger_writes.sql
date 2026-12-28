-- Only the two checked write functions below can call this helper.
-- Files are already in Storage. Links, metadata and the ledger change commit together.
create function private.apply_ledger_photos(
  p_entry public.ledger_entries, p_before uuid[], p_photos jsonb
) returns text[] language plpgsql set search_path = '' as $$
declare
  v_group text := p_entry.installment_group_id;
  v_current uuid[];
  v_keep uuid[] := '{}';
  v_item jsonb;
  v_id uuid;
  v_path text;
  v_removed text[];
begin
  if p_photos is null then return '{}'; end if;
  if jsonb_typeof(p_photos) <> 'array' or jsonb_array_length(p_photos) > 5 then
    raise exception 'Invalid entry photos';
  end if;
  -- Different installments can be edited concurrently, but share the same photo set.
  if v_group is not null then perform pg_advisory_xact_lock(hashtextextended(v_group,0)); end if;
  if v_group is not null and exists (
    select from public.ledger_entries where installment_group_id = v_group and book_id <> p_entry.book_id
  ) then raise exception 'Ambiguous installment group'; end if;
  select coalesce(array_agg(a.receipt_file_id order by a.receipt_file_id), '{}')
    into v_current from public.ledger_entry_attachments a
   where (v_group is null and a.ledger_entry_id = p_entry.id) or a.installment_group_id = v_group;
  if p_before is not null and v_current is distinct from array(select unnest(p_before) order by 1)
    then raise exception 'ledger_entry_conflict'; end if;

  for v_item in select jsonb_array_elements(p_photos) loop
    v_id := (v_item->>'id')::uuid;
    if v_id is not null then
      if not v_id = any(v_current) then raise exception 'ledger_entry_conflict'; end if;
      v_keep := array_append(v_keep, v_id);
      continue;
    end if;

    v_id := (v_item->>'upload_id')::uuid;
    v_path := auth.uid()::text || '/ledger-entry-photos/' || v_id::text || '.jpg';
    if not exists (select from storage.objects where bucket_id = 'receipt-files' and name = v_path)
      then raise exception 'Missing uploaded photo'; end if;
    insert into public.receipt_files(id, user_id, storage_bucket, storage_path, original_filename, content_type)
      values(v_id, auth.uid(), 'receipt-files', v_path, v_item->>'file_name', 'image/jpeg');
    insert into public.ledger_entry_attachments(user_id, ledger_entry_id, installment_group_id, receipt_file_id)
      values(auth.uid(), case when v_group is null then p_entry.id end, v_group, v_id);
  end loop;

  delete from public.ledger_entry_attachments a
   where ((v_group is null and a.ledger_entry_id = p_entry.id) or a.installment_group_id = v_group)
     and a.receipt_file_id = any(v_current) and not a.receipt_file_id = any(v_keep);
  with detached as (
    delete from public.receipt_files f
     where f.id = any(v_current) and not f.id = any(v_keep)
       and not exists (select from public.ledger_entry_attachments a where a.receipt_file_id = f.id)
     returning f.storage_path, f.storage_bucket
  )
  select coalesce(array_agg(storage_path), '{}') into v_removed from detached
   where storage_bucket = 'receipt-files';
  return v_removed;
end $$;
revoke all on function private.apply_ledger_photos(public.ledger_entries, uuid[], jsonb) from public, anon, authenticated;

-- Receipts contain no amounts, notes or photo URLs. Retrying a committed operation
-- never runs ledger/asset triggers again, even after a later edit or deletion.
create table private.ledger_draft_writes (
  actor_id uuid not null references auth.users(id) on delete cascade,
  request_id uuid not null,
  book_id uuid not null references public.ledger_books(id) on delete cascade,
  payload_digest bytea not null,
  entry_ids uuid[] not null default '{}',
  detached_paths text[] not null default '{}',
  primary key (actor_id, request_id)
);
create index ledger_draft_writes_book on private.ledger_draft_writes(book_id);
revoke all on private.ledger_draft_writes from public, anon, authenticated;

-- A retry can arrive after the storage upload, after the commit, or after deletion.
-- Check the whole batch together so none of those retries needs to re-upload media.
create function private.missing_ledger_photos(p_book uuid,p_request uuid,p_edit uuid,p_version timestamptz,p_uploads uuid[])
returns uuid[] language plpgsql stable security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
begin
  if actor is null or private.is_book_editor(p_book) is not true then raise exception 'Book unavailable'; end if;
  if cardinality(p_uploads) > 5 or p_request is null then raise exception 'Invalid entry photos'; end if;
  if exists (select from private.ledger_draft_writes where actor_id=actor and request_id=p_request) then
    return '{}';
  end if;
  if p_edit is not null and not exists (
    select from public.ledger_entries where id=p_edit and book_id=p_book and updated_at=p_version
  ) then raise exception 'ledger_entry_conflict'; end if;
  return array(
    select id from unnest(p_uploads) as files(id)
    where not exists (
      select from storage.objects o where o.bucket_id='receipt-files'
        and o.name=actor::text || '/ledger-entry-photos/' || files.id::text || '.jpg'
    )
  );
end $$;

create function public.missing_ledger_photos(p_book uuid,p_request uuid,p_edit uuid,p_version timestamptz,p_uploads uuid[])
returns uuid[] language sql stable security invoker set search_path = '' as $$
  select private.missing_ledger_photos(p_book,p_request,p_edit,p_version,p_uploads);
$$;
revoke all on function private.missing_ledger_photos(uuid,uuid,uuid,timestamptz,uuid[]),
  public.missing_ledger_photos(uuid,uuid,uuid,timestamptz,uuid[]) from public, anon;
grant execute on function private.missing_ledger_photos(uuid,uuid,uuid,timestamptz,uuid[]),
  public.missing_ledger_photos(uuid,uuid,uuid,timestamptz,uuid[]) to authenticated;

create function private.save_ledger_draft(
  p_book uuid, p_request uuid, p_entries jsonb, p_edit uuid, p_version timestamptz,
  p_before uuid[], p_photos jsonb
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid();
  v_count integer := jsonb_array_length(p_entries);
  v_digest bytea;
  v_saved private.ledger_draft_writes;
  v_first public.ledger_entries;
  v_item public.ledger_entries;
  v_ids uuid[];
  v_rows jsonb;
  v_removed text[] := '{}';
  v_replay boolean;
begin
  if v_user is null or private.is_book_editor(p_book) is not true then raise exception 'Book unavailable'; end if;
  if p_request is null or v_count is null or v_count not between 1 and 99
    or (p_edit is not null and (v_count <> 1 or p_version is null))
    or (p_photos is not null and p_before is null)
    then raise exception 'Invalid ledger request'; end if;
  v_digest := sha256(convert_to(jsonb_build_array(p_book, p_entries, p_edit, p_version, p_before, p_photos)::text, 'UTF8'));
  insert into private.ledger_draft_writes(actor_id, request_id, book_id, payload_digest)
    values(v_user, p_request, p_book, v_digest) on conflict do nothing;
  v_replay := not found;
  if v_replay then
    select * into strict v_saved from private.ledger_draft_writes
      where actor_id = v_user and request_id = p_request;
    if v_saved.payload_digest <> v_digest or v_saved.book_id <> p_book then
      raise exception 'ledger_request_changed';
    end if;
    v_ids := v_saved.entry_ids;
    -- A lost response must not skip cleanup or remove a file that is now referenced.
    v_removed := array(select path from unnest(v_saved.detached_paths) as files(path)
      where not exists (select from public.receipt_files f where f.storage_bucket='receipt-files' and f.storage_path=files.path));
  else
    if p_edit is not null then
      v_item := jsonb_populate_record(null::public.ledger_entries, p_entries->0);
      update public.ledger_entries e set entry_type = v_item.entry_type, occurred_on = v_item.occurred_on,
        amount = v_item.amount, currency = v_item.currency, content = v_item.content,
        category = v_item.category, category_id = v_item.category_id, note = v_item.note,
        metadata = (e.metadata - 'asset_link' - 'installment_status' - 'target_member_id') || v_item.metadata
        where e.id = p_edit and e.book_id = p_book and e.updated_at = p_version returning * into v_first;
      if not found then raise exception 'ledger_entry_conflict'; end if;
      v_ids := array[p_edit];
    else
      with inserted as (
        insert into public.ledger_entries(id, book_id, user_id, source_type, entry_type, occurred_on,
          amount, currency, content, category, category_id, metadata, note,
          installment_group_id, installment_months, installment_order)
        select case when item.ord = 1 then p_request else gen_random_uuid() end,
          p_book, v_user, 'manual', e.entry_type, e.occurred_on, e.amount, e.currency, e.content,
          e.category, e.category_id, e.metadata, e.note,
          case when v_count > 1 then 'installment-' || p_request::text end,
          case when v_count > 1 then v_count end, case when v_count > 1 then item.ord::int end
        from jsonb_array_elements(p_entries) with ordinality item(payload, ord)
        cross join lateral jsonb_populate_record(null::public.ledger_entries, item.payload) e
        returning id, installment_order
      ) select array_agg(id order by installment_order) into v_ids from inserted;
      select * into strict v_first from public.ledger_entries where id = p_request;
    end if;
    v_removed := private.apply_ledger_photos(v_first, p_before, p_photos);
    update private.ledger_draft_writes set entry_ids = v_ids, detached_paths = v_removed
      where actor_id = v_user and request_id = p_request;
  end if;
  select jsonb_agg(to_jsonb(e) order by saved.ord) into v_rows
    from unnest(v_ids) with ordinality saved(id, ord)
    join public.ledger_entries e on e.id = saved.id and e.book_id = p_book;
  if jsonb_array_length(v_rows) is distinct from v_count then raise exception 'ledger_entry_conflict'; end if;
  return jsonb_build_object('entries', v_rows, 'removed', v_removed, 'replayed', v_replay);
end $$;

create function public.save_ledger_draft(
  p_book uuid, p_request uuid, p_entries jsonb, p_edit uuid, p_version timestamptz,
  p_before uuid[], p_photos jsonb
) returns jsonb language sql security invoker set search_path = '' as $$
  select private.save_ledger_draft(p_book, p_request, p_entries, p_edit, p_version, p_before, p_photos);
$$;
revoke all on function private.save_ledger_draft(uuid, uuid, jsonb, uuid, timestamptz, uuid[], jsonb),
  public.save_ledger_draft(uuid, uuid, jsonb, uuid, timestamptz, uuid[], jsonb) from public, anon;
grant execute on function private.save_ledger_draft(uuid, uuid, jsonb, uuid, timestamptz, uuid[], jsonb),
  public.save_ledger_draft(uuid, uuid, jsonb, uuid, timestamptz, uuid[], jsonb) to authenticated;

create function private.delete_ledger_entry_with_photos(p_entry uuid)
returns text[] language plpgsql security definer set search_path = '' as $$
declare
  v_entry public.ledger_entries;
  v_removed text[] := '{}';
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_entry from public.ledger_entries where id = p_entry for update;
  if not found then return v_removed; end if;
  if private.is_book_editor(v_entry.book_id) is not true then raise exception 'Book unavailable'; end if;
  if v_entry.installment_group_id is not null then
    perform pg_advisory_xact_lock(hashtextextended(v_entry.installment_group_id,0));
  end if;
  if v_entry.installment_group_id is not null and exists (
    select from public.ledger_entries where installment_group_id = v_entry.installment_group_id and id <> p_entry
  ) then
    -- Other installments still reference the shared files.
    v_entry.installment_group_id := null;
  end if;
  v_removed := private.apply_ledger_photos(v_entry, null, '[]');
  delete from public.ledger_entries where id = p_entry;
  return v_removed;
end $$;

create function public.delete_ledger_entry_with_photos(p_entry uuid)
returns text[] language sql security invoker set search_path = '' as $$
  select private.delete_ledger_entry_with_photos(p_entry);
$$;
revoke all on function public.delete_ledger_entry_with_photos(uuid), private.delete_ledger_entry_with_photos(uuid) from public, anon;
grant execute on function public.delete_ledger_entry_with_photos(uuid), private.delete_ledger_entry_with_photos(uuid) to authenticated;
