import Decimal from "decimal.js";
import type { AllEntriesDateRange, AllEntriesEntryTypeFilter } from "../constants/allEntries";
import { LedgerQueryConfig } from "../constants/ledgerQueries";
import { AppMessages } from "../constants/messages";
import { fetchEnrichedLedgerEntryRows, type LedgerEntriesPageCursor } from "./ledgerEntries";
import { resolveDisplayCurrency } from "./currencyPreference";
import { matchesLedgerMember } from "./ledgerMemberFilter";
import { supabase } from "./supabase";

const FILTERED_TOTALS_RPC = "get_filtered_ledger_totals";
const MISSING_RPC_CODE = "PGRST202";
const MEMBER_ID_PREFIX = "id:";
let totalsRpcAvailable = true;

export type FilteredLedgerQuery = {
  activeBookId: string | null;
  selectedCategoryIds: readonly string[];
  memberKeys?: readonly string[];
  searchQuery: string;
  dateRange?: AllEntriesDateRange | null;
  entryTypeFilter?: AllEntriesEntryTypeFilter;
};
export type FilteredLedgerTotal = { currency: string; expense: number; income: number };
export function filteredLedgerQueryKey(query: FilteredLedgerQuery): string {
  return JSON.stringify([
    query.activeBookId,
    query.selectedCategoryIds,
    query.searchQuery,
    query.dateRange,
    query.entryTypeFilter,
    query.memberKeys,
  ]);
}
export async function fetchFilteredLedgerTotals(
  query: FilteredLedgerQuery,
  signal: AbortSignal,
): Promise<FilteredLedgerTotal[]> {
  if (!query.activeBookId) return [];
  if (signal.aborted) throw new Error("Aborted");
  const members = query.memberKeys ?? [];
  // Reports can also refer to former members by display name. Preserve those legacy matches.
  if (totalsRpcAvailable && members.every((key) => key.startsWith(MEMBER_ID_PREFIX))) {
    const { data, error } = await supabase
      .rpc(FILTERED_TOTALS_RPC, {
        p_book_id: query.activeBookId,
        p_default_currency: resolveDisplayCurrency(),
        p_date_from: query.dateRange?.startDate ?? null,
        p_date_to: query.dateRange?.endDate ?? null,
        p_category_ids: query.selectedCategoryIds.length ? query.selectedCategoryIds : null,
        p_search: query.searchQuery.trim(),
        p_entry_type: query.entryTypeFilter === "all" ? null : (query.entryTypeFilter ?? null),
        p_member_ids: members.length
          ? members.map((key) => key.slice(MEMBER_ID_PREFIX.length))
          : null,
      })
      .abortSignal(signal)
      .returns<FilteredLedgerTotal[]>();
    if (signal.aborted) throw new Error("Aborted");
    if (!error) {
      if (!Array.isArray(data)) throw new Error(AppMessages.ledgerError);
      return data;
    }
    if (error.code !== MISSING_RPC_CODE) throw error;
    // During a staged rollout, probe for the missing function only once per app session.
    totalsRpcAvailable = false;
  }

  const totals = new Map<string, { expense: Decimal; income: Decimal }>();
  let cursor: LedgerEntriesPageCursor | null = null;
  let offset = 0;
  const seen = new Set<string>();
  while (!signal.aborted) {
    const rows = await fetchEnrichedLedgerEntryRows(query.activeBookId, {
      ascending: false,
      orderBy: "created_at",
      categoryIds: query.selectedCategoryIds,
      dateFrom: query.dateRange?.startDate,
      dateTo: query.dateRange?.endDate,
      searchQuery: query.searchQuery.trim(),
      cursor: query.searchQuery.trim() ? null : cursor,
      pageOffset: query.searchQuery.trim() ? offset : 0,
      limit: LedgerQueryConfig.filteredTotalsPageSize,
      signal,
    });
    if (signal.aborted) throw new Error("Aborted");
    if (!rows.length)
      return [...totals].map(([currency, total]) => ({
        currency,
        expense: total.expense.toNumber(),
        income: total.income.toNumber(),
      }));
    for (const row of rows) {
      if (seen.has(row.id)) throw new Error("Repeated ledger summary page");
      seen.add(row.id);
      if (
        query.entryTypeFilter &&
        query.entryTypeFilter !== "all" &&
        row.entry_type !== query.entryTypeFilter
      )
        continue;
      if (!matchesLedgerMember(row, query.memberKeys)) continue;
      const currency = row.currency || resolveDisplayCurrency();
      let total = totals.get(currency);
      if (!total) {
        total = { expense: new Decimal(0), income: new Decimal(0) };
        totals.set(currency, total);
      }
      total[row.entry_type] = total[row.entry_type].plus(row.amount);
    }
    offset += rows.length;
    const last = rows[rows.length - 1];
    cursor = { createdAt: last.created_at, id: last.id };
  }
  throw new Error("Aborted");
}
