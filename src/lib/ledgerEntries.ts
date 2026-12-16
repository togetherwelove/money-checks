import type { LedgerEntryType } from "../types/ledger";
import {
  DEFAULT_MEMBER_DISPLAY_NAME,
  DELETED_MEMBER_DISPLAY_NAME,
} from "../constants/ledgerDisplay";
import { LedgerQueryConfig, LedgerEntrySelectColumns } from "../constants/ledgerQueries";
import type { LedgerEntry } from "../types/ledger";
import type {
  EnrichedLedgerEntryRow,
  LedgerEntryRow,
  LedgerEntrySummaryRow,
} from "../types/supabase";
import { mapLedgerEntryRow } from "../utils/ledgerMapper";
import { resolveDisplayCurrency } from "./currencyPreference";
import { buildLedgerEntryMetadata, resolveLedgerEntryTargetMemberId } from "./ledgerEntryMetadata";
import { matchesLedgerMember } from "./ledgerMemberFilter";
import {
  createLedgerEntryPhotoSignedUrlMap,
  deleteLedgerEntryPhotoAttachmentsForEntries,
  mapLedgerEntryPhotoAttachmentFromReceiptFile,
  syncLedgerEntryPhotoAttachments,
} from "./ledgerEntryPhotoAttachments";
import { createPerformanceTrace } from "./performanceTrace";
import { supabase } from "./supabase";
import { deleteAssetLinkedEntry } from "./deleteAssetLinkedEntry";
import { AssetLinkConfig } from "../constants/assetLink";

const LEDGER_TABLE = "ledger_entries";
const GET_ENRICHED_LEDGER_ENTRIES_FUNCTION = "get_enriched_ledger_entries";
const GET_ENRICHED_LEDGER_ENTRIES_V2_FUNCTION = "get_enriched_ledger_entries_v2";
const GET_LEDGER_ENTRY_SUMMARIES_FUNCTION = "get_ledger_entry_summaries_with_names";
const DEFAULT_SOURCE_TYPE = "manual";

export type LedgerEntriesPageCursor = {
  createdAt: string;
  id: string;
  offset?: number;
};

type LedgerEntryOrderBy = "created_at" | "occurred_on";

export async function fetchLedgerEntries(
  bookId: string,
  dateFrom?: string,
  dateTo?: string,
  options?: {
    ascending?: boolean;
    orderBy?: LedgerEntryOrderBy;
    cursor?: LedgerEntriesPageCursor | null;
    limit?: number;
    includePhotoSignedUrls?: boolean;
    signal?: AbortSignal;
  },
): Promise<LedgerEntry[]> {
  const trace = createPerformanceTrace("LedgerEntriesQuery", {
    bookId,
    dateFrom: dateFrom ?? null,
    dateTo: dateTo ?? null,
    step: "fetch_ledger_entries",
  });
  const rows = await fetchEnrichedLedgerEntryRows(bookId, {
    ascending: options?.ascending ?? true,
    dateFrom,
    dateTo,
    orderBy: options?.orderBy ?? "occurred_on",
    cursor: options?.cursor,
    limit: options?.limit,
    signal: options?.signal,
  });
  if (options?.signal?.aborted) throw new Error("Aborted");
  trace("fetched_ledger_entries_rows", { rowCount: rows.length });

  const entries = await mapEnrichedLedgerEntries(rows, {
    includePhotoAttachments: true,
    includePhotoSignedUrls: options?.includePhotoSignedUrls,
  });
  trace("mapped_ledger_entries", { entryCount: entries.length });
  return entries;
}

export async function fetchLedgerEntriesSummary(
  bookId: string,
  dateFrom?: string,
  dateTo?: string,
  signal?: AbortSignal,
): Promise<LedgerEntry[]> {
  const trace = createPerformanceTrace("LedgerEntriesQuery", {
    bookId,
    dateFrom: dateFrom ?? null,
    dateTo: dateTo ?? null,
    step: "fetch_ledger_entries_summary",
  });
  const query = supabase.rpc(GET_LEDGER_ENTRY_SUMMARIES_FUNCTION, {
    date_from: dateFrom ?? null,
    date_to: dateTo ?? null,
    target_book_id: bookId,
  });
  if (signal) query.abortSignal(signal);
  const { data, error } = await query.returns<LedgerEntrySummaryRow[]>();
  const rows = Array.isArray(data) ? data : [];
  trace("fetched_ledger_entry_summary_rows", { rowCount: rows.length });

  if (error) {
    throw error;
  }

  const entries = mapLedgerEntrySummaries(rows);
  trace("mapped_ledger_entry_summaries", { entryCount: entries.length });
  return entries;
}

export async function fetchLedgerEntriesPage(
  bookId: string,
  params: {
    cursor?: LedgerEntriesPageCursor | null;
    limit: number;
    ascending?: boolean;
    categoryIds?: readonly string[];
    orderBy?: LedgerEntryOrderBy;
    searchQuery?: string;
    dateFrom?: string;
    dateTo?: string;
    entryType?: LedgerEntryType;
    memberKeys?: readonly string[];
    signal?: AbortSignal;
  },
): Promise<{
  entries: LedgerEntry[];
  hasMore: boolean;
  nextCursor: LedgerEntriesPageCursor | null;
}> {
  const {
    cursor,
    limit,
    ascending = true,
    categoryIds,
    orderBy = "created_at",
    searchQuery,
  } = params;
  const normalizedSearchQuery = normalizeLedgerEntrySearchQuery(searchQuery);
  const usesOffsetPagination = Boolean(normalizedSearchQuery);
  const pageOffset = usesOffsetPagination ? (cursor?.offset ?? 0) : 0;
  const filterLocally = Boolean(params.entryType || params.memberKeys?.length);
  const matchingRows: EnrichedLedgerEntryRow[] = [];
  const matchedOffsets: number[] = [];
  let scanCursor = usesOffsetPagination ? null : cursor;
  let scanOffset = pageOffset;
  while (matchingRows.length <= limit) {
    if (params.signal?.aborted) throw new Error("Aborted");
    // A refresh can span several pages. Bound each RPC and include one lookahead row.
    const scanLimit = filterLocally
      ? LedgerQueryConfig.filteredTotalsPageSize
      : Math.min(limit + 1 - matchingRows.length, LedgerQueryConfig.filteredTotalsPageSize);
    const rows = await fetchEnrichedLedgerEntryRows(bookId, {
      ascending,
      categoryIds,
      dateFrom: params.dateFrom,
      dateTo: params.dateTo,
      cursor: !usesOffsetPagination && orderBy === "created_at" ? scanCursor : null,
      limit: scanLimit,
      signal: params.signal,
      orderBy,
      pageOffset: scanOffset,
      searchQuery: normalizedSearchQuery,
    });
    if (!rows.length) break;
    rows.forEach((row, index) => {
      if (
        (!params.entryType || row.entry_type === params.entryType) &&
        matchesLedgerMember(row, params.memberKeys)
      ) {
        matchingRows.push(row);
        matchedOffsets.push(scanOffset + index + 1);
      }
    });
    if (matchingRows.length > limit || (!filterLocally && rows.length < scanLimit)) break;
    const last = rows[rows.length - 1];
    if (scanCursor?.id === last.id) throw new Error("Repeated ledger page");
    scanCursor = { createdAt: last.created_at, id: last.id };
    if (usesOffsetPagination || orderBy !== "created_at") scanOffset += rows.length;
  }
  const visibleRows = matchingRows.slice(0, limit);
  const lastRow = visibleRows[visibleRows.length - 1];
  return {
    entries: await mapEnrichedLedgerEntries(visibleRows, { includePhotoAttachments: false }),
    hasMore: matchingRows.length > limit,
    nextCursor: lastRow
      ? {
          createdAt: lastRow.created_at,
          id: lastRow.id,
          offset: usesOffsetPagination ? matchedOffsets[visibleRows.length - 1] : undefined,
        }
      : null,
  };
}

function normalizeLedgerEntrySearchQuery(searchQuery?: string): string {
  return searchQuery?.trim() ?? "";
}

export async function fetchEnrichedLedgerEntryRows(
  bookId: string,
  params: {
    ascending: boolean;
    categoryIds?: readonly string[];
    cursor?: LedgerEntriesPageCursor | null;
    dateFrom?: string | null;
    dateTo?: string | null;
    installmentGroupId?: string | null;
    limit?: number | null;
    orderBy: LedgerEntryOrderBy;
    pageOffset?: number;
    searchQuery?: string;
    signal?: AbortSignal;
  },
): Promise<EnrichedLedgerEntryRow[]> {
  const commonRpcParams = {
    date_from: params.dateFrom ?? null,
    date_to: params.dateTo ?? null,
    installment_group_filter: params.installmentGroupId ?? null,
    order_ascending: params.ascending,
    order_by_column: params.orderBy,
    page_cursor_created_at: params.cursor?.createdAt ?? null,
    page_cursor_id: params.cursor?.id ?? null,
    page_limit: params.limit ?? null,
    page_offset: params.pageOffset ?? 0,
    search_query: params.searchQuery ?? null,
    target_book_id: bookId,
  };
  let query =
    params.categoryIds === undefined
      ? supabase.rpc(GET_ENRICHED_LEDGER_ENTRIES_FUNCTION, {
          ...commonRpcParams,
          category_filter: null,
        })
      : supabase.rpc(GET_ENRICHED_LEDGER_ENTRIES_V2_FUNCTION, {
          ...commonRpcParams,
          category_filters: params.categoryIds.length > 0 ? [...new Set(params.categoryIds)] : null,
        });
  if (params.signal) query = query.abortSignal(params.signal);
  const { data, error } = await query.returns<EnrichedLedgerEntryRow[]>();

  if (error) {
    throw error;
  }

  return Array.isArray(data) ? data : [];
}

export async function fetchFirstLedgerEntryDate(bookId: string): Promise<string | null> {
  const { data, error } = await supabase
    .from(LEDGER_TABLE)
    .select("occurred_on")
    .eq("book_id", bookId)
    .order("occurred_on", { ascending: true })
    .limit(1)
    .maybeSingle<{ occurred_on: string }>();

  if (error) {
    throw error;
  }

  return data?.occurred_on ?? null;
}

export async function fetchLedgerEntryDateBounds(bookId: string): Promise<{
  firstDate: string;
  lastDate: string;
} | null> {
  const [firstResult, lastResult] = await Promise.all([
    supabase
      .from(LEDGER_TABLE)
      .select("occurred_on")
      .eq("book_id", bookId)
      .order("occurred_on", { ascending: true })
      .limit(1)
      .maybeSingle<{ occurred_on: string }>(),
    supabase
      .from(LEDGER_TABLE)
      .select("occurred_on")
      .eq("book_id", bookId)
      .order("occurred_on", { ascending: false })
      .limit(1)
      .maybeSingle<{ occurred_on: string }>(),
  ]);

  if (firstResult.error) {
    throw firstResult.error;
  }

  if (lastResult.error) {
    throw lastResult.error;
  }

  if (!firstResult.data?.occurred_on || !lastResult.data?.occurred_on) {
    return null;
  }

  return {
    firstDate: firstResult.data.occurred_on,
    lastDate: lastResult.data.occurred_on,
  };
}

export async function insertLedgerEntry(
  bookId: string,
  userId: string,
  entry: LedgerEntry,
): Promise<LedgerEntry> {
  const [savedEntry] = await insertLedgerEntries(bookId, userId, [entry]);
  if (!savedEntry) {
    throw new Error("Failed to create ledger entry.");
  }

  return savedEntry;
}

export async function insertLedgerEntries(
  bookId: string,
  userId: string,
  entries: LedgerEntry[],
): Promise<LedgerEntry[]> {
  const trace = createPerformanceTrace("LedgerEntriesWrite", {
    bookId,
    entryCount: entries.length,
    photoCount: entries[0]?.photoAttachments.length ?? 0,
    step: "insert_ledger_entries",
  });
  const payload = entries.map((entry) => ({
    ...(entry.assetLink?.requestId ? { id: entry.assetLink.requestId } : {}),
    book_id: bookId,
    user_id: userId,
    source_type: DEFAULT_SOURCE_TYPE,
    entry_type: entry.type,
    occurred_on: entry.date,
    amount: entry.amount,
    content: entry.content,
    currency: entry.currency ?? resolveDisplayCurrency(),
    category: entry.category,
    category_id: entry.categoryId,
    metadata: buildLedgerEntryMetadata(
      entry.targetMemberId ?? userId,
      entry.installmentStatus,
      entry.assetLink,
    ),
    installment_group_id: entry.installmentGroupId ?? null,
    installment_months: entry.installmentMonths ?? null,
    installment_order: entry.installmentOrder ?? null,
    note: entry.note,
  }));
  const table = supabase.from(LEDGER_TABLE);
  const write = entries.some((entry) => entry.assetLink?.requestId)
    ? table.upsert(payload, { onConflict: "id" })
    : table.insert(payload);
  const { data, error } = await write
    .select(LedgerEntrySelectColumns.list)
    .returns<LedgerEntryRow[]>();

  if (error || !data) {
    throw error ?? new Error("Failed to create ledger entries.");
  }
  trace("inserted_ledger_entry_rows", { rowCount: data.length });

  let savedPhotoAttachments = entries[0]?.photoAttachments ?? [];
  if (entries.length > 0) {
    const targetInstallmentGroupId = data[0]?.installment_group_id ?? null;
    const photoAttachments = entries[0]?.photoAttachments ?? [];
    if (data[0]?.id && photoAttachments.length > 0) {
      savedPhotoAttachments = await syncLedgerEntryPhotoAttachments({
        entryId: data[0].id,
        installmentGroupId: targetInstallmentGroupId,
        photoAttachments,
        userId,
      });
      trace("synced_ledger_entry_photos", { photoCount: savedPhotoAttachments.length });
    }
  }

  const savedEntries = data.map((row, index) =>
    mapSavedLedgerEntry(row, entries[index] ?? entries[0], savedPhotoAttachments),
  );
  trace("completed_insert", { savedEntryCount: savedEntries.length });
  return savedEntries;
}

export async function updateLedgerEntry(
  entry: LedgerEntry,
  options?: { syncPhotoAttachments?: boolean },
): Promise<LedgerEntry> {
  const trace = createPerformanceTrace("LedgerEntriesWrite", {
    entryId: entry.id,
    photoCount: entry.photoAttachments.length,
    step: "update_ledger_entry",
    syncPhotoAttachments: options?.syncPhotoAttachments !== false,
  });
  const { data, error } = await supabase
    .from(LEDGER_TABLE)
    .update({
      entry_type: entry.type,
      occurred_on: entry.date,
      amount: entry.amount,
      currency: entry.currency ?? resolveDisplayCurrency(),
      content: entry.content,
      category: entry.category,
      category_id: entry.categoryId,
      metadata: buildLedgerEntryMetadata(
        entry.targetMemberId ?? entry.authorId ?? "",
        entry.installmentStatus,
        entry.assetLink,
      ),
      note: entry.note,
    })
    .eq("id", entry.id)
    .select(LedgerEntrySelectColumns.list)
    .single<LedgerEntryRow>();

  if (error || !data) {
    throw error ?? new Error("Failed to update ledger entry.");
  }
  trace("updated_ledger_entry_row");

  const savedPhotoAttachments =
    options?.syncPhotoAttachments === false
      ? entry.photoAttachments
      : await syncLedgerEntryPhotoAttachments({
          entryId: data.id,
          installmentGroupId: data.installment_group_id,
          photoAttachments: entry.photoAttachments,
          userId: await resolveLedgerEntryAttachmentOwnerId(data.user_id),
        });
  trace("completed_update", { savedPhotoCount: savedPhotoAttachments.length });
  return mapSavedLedgerEntry(data, entry, savedPhotoAttachments);
}

export async function deleteLedgerEntry(entryId: string): Promise<void> {
  const { data: entryRows, error: entryRowsError } = await supabase
    .from(LEDGER_TABLE)
    .select(LedgerEntrySelectColumns.attachmentCleanup)
    .eq("id", entryId)
    .returns<Pick<LedgerEntryRow, "id" | "installment_group_id" | "metadata">[]>();

  if (entryRowsError) {
    throw entryRowsError;
  }

  if (entryRows?.some((row) => row.metadata?.[AssetLinkConfig.metadataKey])) {
    await deleteAssetLinkedEntry(entryId);
    return;
  }
  await deleteLedgerEntryPhotoAttachmentsForEntries(entryRows ?? []);

  const { error } = await supabase.from(LEDGER_TABLE).delete().eq("id", entryId);
  if (error) {
    throw error;
  }
}

export async function fetchLedgerEntriesByInstallmentGroup(
  bookId: string,
  installmentGroupId: string,
  options?: { includePhotoAttachments?: boolean },
): Promise<LedgerEntry[]> {
  const rows = await fetchEnrichedLedgerEntryRows(bookId, {
    ascending: true,
    installmentGroupId,
    orderBy: "occurred_on",
  });
  return mapEnrichedLedgerEntries(rows, {
    includePhotoAttachments: options?.includePhotoAttachments ?? false,
  });
}

export function mapLedgerEntrySummaries(rows: LedgerEntrySummaryRow[]): LedgerEntry[] {
  return rows.map((row) => ({
    ...mapLedgerEntryRow(row, resolveAuthorDisplayName(row)),
    targetMemberName: resolveTargetMemberDisplayName(row),
  }));
}

function mapSavedLedgerEntry(
  row: LedgerEntryRow,
  sourceEntry: LedgerEntry | undefined,
  photoAttachments: LedgerEntry["photoAttachments"],
): LedgerEntry {
  const mappedEntry = mapLedgerEntryRow(row, sourceEntry?.authorName);
  return {
    ...sourceEntry,
    ...mappedEntry,
    authorHasBookAccess: sourceEntry?.authorHasBookAccess ?? Boolean(row.user_id),
    photoAttachments,
    targetMemberHasBookAccess:
      sourceEntry?.targetMemberHasBookAccess ?? Boolean(mappedEntry.targetMemberId),
  };
}

async function mapEnrichedLedgerEntries(
  rows: EnrichedLedgerEntryRow[],
  options: { includePhotoAttachments: boolean; includePhotoSignedUrls?: boolean },
): Promise<LedgerEntry[]> {
  const receiptFileRows = options.includePhotoAttachments
    ? rows.flatMap((row) => normalizeEnrichedPhotoAttachmentRows(row.photo_attachments))
    : [];
  const signedUrlMap =
    options.includePhotoSignedUrls === false
      ? new Map<string, string>()
      : await createLedgerEntryPhotoSignedUrlMap(receiptFileRows);

  return rows.map((row) => ({
    ...mapLedgerEntryRow(row, resolveAuthorDisplayName(row)),
    authorHasBookAccess: row.author_has_book_access,
    photoAttachments: options.includePhotoAttachments
      ? normalizeEnrichedPhotoAttachmentRows(row.photo_attachments).map((attachmentRow) =>
          mapLedgerEntryPhotoAttachmentFromReceiptFile(
            attachmentRow,
            signedUrlMap.get(attachmentRow.id),
          ),
        )
      : [],
    targetMemberHasBookAccess: row.target_member_has_book_access,
    targetMemberName: resolveTargetMemberDisplayName(row),
  }));
}

function resolveAuthorDisplayName(row: LedgerEntrySummaryRow): string {
  if (!row.user_id) {
    return DELETED_MEMBER_DISPLAY_NAME;
  }

  return row.author_display_name?.trim() || DEFAULT_MEMBER_DISPLAY_NAME;
}

function resolveTargetMemberDisplayName(row: LedgerEntrySummaryRow): string {
  const targetMemberName = row.target_member_display_name?.trim();
  if (targetMemberName) {
    return targetMemberName;
  }

  const targetMemberId = resolveLedgerEntryTargetMemberId(row);
  if (!targetMemberId || targetMemberId === row.user_id) {
    return resolveAuthorDisplayName(row);
  }

  return DELETED_MEMBER_DISPLAY_NAME;
}

async function resolveLedgerEntryAttachmentOwnerId(entryUserId: string | null): Promise<string> {
  if (entryUserId) {
    return entryUserId;
  }

  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user?.id) {
    throw error ?? new Error("Authenticated user is required to update ledger entry photos.");
  }

  return data.user.id;
}

function normalizeEnrichedPhotoAttachmentRows(
  photoAttachments: EnrichedLedgerEntryRow["photo_attachments"],
) {
  return Array.isArray(photoAttachments) ? photoAttachments : [];
}
