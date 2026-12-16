-- Run only after checking for equivalent production indexes and available headroom.
-- Each concurrent build must run separately outside a transaction.
create index concurrently if not exists ledger_book_members_user_created_book_idx
  on public.ledger_book_members (user_id, created_at, book_id);

create index concurrently if not exists personal_asset_valuations_book_id_idx
  on public.personal_asset_valuations (book_id, id);

create index concurrently if not exists ledger_asset_movements_book_asset_entry_idx
  on public.ledger_asset_movements (book_id, asset_id, entry_id);

create index concurrently if not exists ledger_asset_movements_entry_idx
  on public.ledger_asset_movements (entry_id);
