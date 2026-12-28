import { DELETED_MEMBER_DISPLAY_NAME } from "../constants/ledgerDisplay";
import { LedgerQueryConfig } from "../constants/ledgerQueries";
import type { LedgerEntry } from "../types/ledger";
import type { EnrichedLedgerEntryRow, LedgerEntrySummaryRow } from "../types/supabase";
import type { LedgerListParams } from "./ledgerEntries";
import { ledgerMemberKey, MEMBER_ID_PREFIX } from "./ledgerMemberFilter";
import { supabase } from "./supabase";

const LIST_RPC = "get_ledger_list_page";
const MISSING_RPC_CODE = "PGRST202";
const DELETED_MEMBER = ledgerMemberKey(null, DELETED_MEMBER_DISPLAY_NAME);
type ListRow = Omit<EnrichedLedgerEntryRow, "photo_attachments"> & { revision: string };
// A row is reusable only for this exact server revision, including display names and membership.
const revisions = new WeakMap<LedgerEntry, string>();

export async function fetchLedgerListPage(
  bookId: string,
  params: LedgerListParams,
  mapEntry: (row: LedgerEntrySummaryRow) => LedgerEntry,
) {
  const keys = params.memberKeys ?? [];
  if (
    params.orderBy === "occurred_on" ||
    keys.some((k) => !k.startsWith(MEMBER_ID_PREFIX) && k !== DELETED_MEMBER)
  )
    return null;
  const ids = keys
    .filter((k) => k.startsWith(MEMBER_ID_PREFIX))
    .map((k) => k.slice(MEMBER_ID_PREFIX.length));
  const categories = [...new Set(params.categoryIds?.map((id) => id.trim()).filter(Boolean))];
  const search = params.searchQuery?.trim() ?? "";
  const offset = search ? (params.cursor?.offset ?? 0) : 0;
  const entries: LedgerEntry[] = [];
  const seen = new Set<string>();
  let cursor = search ? null : params.cursor;
  while (entries.length <= params.limit) {
    if (params.signal?.aborted) throw new Error("Aborted");
    const limit = Math.min(
      LedgerQueryConfig.listRefreshBatchSize,
      params.limit + 1 - entries.length,
    );
    const known = new Map<string, LedgerEntry>();
    const versions: Record<string, string> = {};
    for (const entry of params.previousEntries?.slice(entries.length, entries.length + limit) ??
      []) {
      const revision = revisions.get(entry);
      if (revision) {
        known.set(entry.id, entry);
        versions[entry.id] = revision;
      }
    }
    const query = supabase.rpc(LIST_RPC, {
      p_book_id: bookId,
      p_date_from: params.dateFrom ?? null,
      p_date_to: params.dateTo ?? null,
      p_category_ids: categories.length ? categories : null,
      p_search: search,
      p_entry_type: params.entryType ?? null,
      p_member_ids: keys.length ? ids : null,
      p_include_deleted: keys.includes(DELETED_MEMBER),
      p_ascending: params.ascending ?? true,
      p_cursor_time: cursor?.createdAt ?? null,
      p_cursor_id: cursor?.id ?? null,
      p_offset: search ? offset + entries.length : 0,
      p_limit: limit,
      p_known: versions,
    });
    if (params.signal) query.abortSignal(params.signal);
    const { data, error } = await query.returns<(ListRow | string)[]>();
    if (params.signal?.aborted) throw new Error("Aborted");
    if (error?.code === MISSING_RPC_CODE && !entries.length) return null;
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Missing ledger list");
    for (const row of data) {
      let entry: LedgerEntry | undefined;
      if (typeof row === "string") entry = known.get(row);
      else {
        entry = mapEntry(row);
        entry.authorHasBookAccess = row.author_has_book_access;
        entry.targetMemberHasBookAccess = row.target_member_has_book_access;
        revisions.set(entry, row.revision);
      }
      if (!entry?.createdAt || seen.has(entry.id)) throw new Error("Invalid ledger list");
      seen.add(entry.id);
      entries.push(entry);
    }
    if (data.length < limit) break;
    const last = entries[entries.length - 1];
    if (!search && last.createdAt) cursor = { createdAt: last.createdAt, id: last.id };
  }
  const hasMore = entries.length > params.limit;
  if (hasMore) entries.pop();
  const last = entries[entries.length - 1];
  return {
    entries,
    hasMore,
    nextCursor: last?.createdAt
      ? {
          createdAt: last.createdAt,
          id: last.id,
          offset: search ? offset + entries.length : undefined,
        }
      : null,
  };
}
