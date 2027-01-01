import type { LedgerEntryType, InsightEntry } from "../types/ledger";
import {
  DEFAULT_MEMBER_DISPLAY_NAME,
  DELETED_MEMBER_DISPLAY_NAME,
} from "../constants/ledgerDisplay";
import { LedgerQueryConfig } from "../constants/ledgerQueries";
import type { LedgerEntry } from "../types/ledger";
import type { EnrichedLedgerEntryRow, LedgerEntrySummaryRow } from "../types/supabase";
import { mapLedgerEntryRow } from "../utils/ledgerMapper";
import { resolveLedgerEntryTargetMemberId } from "./ledgerEntryMetadata";
import { fetchLedgerListPage } from "./ledgerListPage";
import { matchesLedgerMember } from "./ledgerMemberFilter";
import {
  createLedgerEntryPhotoSignedUrlMap,
  mapLedgerEntryPhotoAttachmentFromReceiptFile,
} from "./ledgerEntryPhotoAttachments";
import { createPerformanceTrace } from "./performanceTrace";
import { supabase } from "./supabase";

const LEDGER_TABLE = "ledger_entries";
const GET_ENRICHED_LEDGER_ENTRIES_FUNCTION = "get_enriched_ledger_entries";
const GET_ENRICHED_LEDGER_ENTRIES_V2_FUNCTION = "get_enriched_ledger_entries_v2";
const GET_LEDGER_ENTRY_SUMMARIES_FUNCTION = "get_ledger_entry_summaries_with_names";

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
  const entries: LedgerEntry[] = [];
  const pageSize = LedgerQueryConfig.summaryPageSize;
  const seen = new Set<string>();
  let expected: number | null = null;
  do {
    if (signal?.aborted) throw new Error("Aborted");
    const query = supabase
      .rpc(
        GET_LEDGER_ENTRY_SUMMARIES_FUNCTION,
        {
          date_from: dateFrom ?? null,
          date_to: dateTo ?? null,
          target_book_id: bookId,
        },
        { count: "exact" },
      )
      .order("occurred_on")
      .order("id")
      .range(entries.length, entries.length + pageSize - 1);
    if (signal) query.abortSignal(signal);
    const { data, error, count } = await query.returns<LedgerEntrySummaryRow[]>();
    if (error) throw error;
    if (!Array.isArray(data) || (expected !== null && count !== expected))
      throw new Error("Incomplete ledger summary");
    expected = count ?? null;
    if (!data.length) {
      if (expected !== null && entries.length !== expected)
        throw new Error("Incomplete ledger summary");
      break;
    }
    for (const row of data) {
      if (seen.has(row.id)) throw new Error("Repeated summary page");
      seen.add(row.id);
    }
    entries.push(...mapLedgerEntrySummaries(data));
  } while (expected === null || entries.length < expected);
  trace("mapped_ledger_entry_summaries", { entryCount: entries.length });
  return entries;
}

export async function fetchLedgerBreakdown(
  bookId: string,
  signal: AbortSignal,
): Promise<InsightEntry[]> {
  const { data, error } = await supabase
    .rpc("get_ledger_breakdown", { p_book: bookId })
    .abortSignal(signal)
    .returns<InsightEntry[]>();
  if (error) throw error;
  if (!Array.isArray(data)) throw new Error("Missing ledger breakdown");
  return data.map((row) => ({
    ...row,
    targetMemberName:
      row.targetMemberName?.trim() ||
      (row.targetMemberId ? DEFAULT_MEMBER_DISPLAY_NAME : DELETED_MEMBER_DISPLAY_NAME),
  }));
}

export type LedgerListParams = {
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
  previousEntries?: readonly LedgerEntry[];
};

export async function fetchLedgerEntriesPage(
  bookId: string,
  params: LedgerListParams,
): Promise<{
  entries: LedgerEntry[];
  hasMore: boolean;
  nextCursor: LedgerEntriesPageCursor | null;
}> {
  const page = await fetchLedgerListPage(bookId, params, mapSummary);
  if (page) return page;
  // Older servers and historical name-only filters use the original paged query.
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

export async function fetchLatestLedgerEntry(bookId: string, entryId: string) {
  const { data, error } = await supabase
    .from(LEDGER_TABLE)
    .select("occurred_on")
    .eq("book_id", bookId)
    .eq("id", entryId)
    .maybeSingle<{ occurred_on: string }>();
  if (error) throw error;
  if (!data) return;
  const day = await fetchLedgerEntries(bookId, data.occurred_on, data.occurred_on);
  return day.find((entry) => entry.id === entryId);
}

export async function fetchFirstLedgerEntryDate(
  bookId: string,
  signal?: AbortSignal,
): Promise<string | null> {
  let query = supabase
    .from(LEDGER_TABLE)
    .select("occurred_on")
    .eq("book_id", bookId)
    .order("occurred_on", { ascending: true })
    .limit(1);
  if (signal) query = query.abortSignal(signal);
  const { data, error } = await query.maybeSingle<{ occurred_on: string }>();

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
  return rows.map(mapSummary);
}

function mapSummary(row: LedgerEntrySummaryRow): LedgerEntry {
  return {
    ...mapLedgerEntryRow(row, resolveAuthorDisplayName(row)),
    targetMemberName: resolveTargetMemberDisplayName(row),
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

function normalizeEnrichedPhotoAttachmentRows(
  photoAttachments: EnrichedLedgerEntryRow["photo_attachments"],
) {
  return Array.isArray(photoAttachments) ? photoAttachments : [];
}
