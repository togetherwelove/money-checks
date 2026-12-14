import {
  LedgerEntrySelectColumns,
  LedgerQueryConfig,
  LedgerRealtimeConfig,
} from "../constants/ledgerQueries";
import type { LedgerEntryRow } from "../types/supabase";
import { getMonthKey, parseIsoDate, toIsoDate } from "../utils/calendar";
import { rankDailyExpenses, type YearHeatmap } from "../utils/calendarHeatmap";
import { supabase } from "./supabase";

type ExpenseRow = Pick<LedgerEntryRow, "id" | "occurred_on" | "amount">;

export async function fetchYearHeatmap(
  bookId: string,
  year: number,
  signal: AbortSignal,
): Promise<YearHeatmap> {
  const start = toIsoDate(new Date(year, 0, 1));
  const end = toIsoDate(new Date(year + 1, 0, 0));
  const months = new Map<string, Map<number, number>>();
  const pageSize = LedgerQueryConfig.calendarHeatmapPageSize;
  let cursor: string | undefined;
  while (!signal.aborted) {
    const query = supabase
      .from(LedgerRealtimeConfig.ledgerEntriesTable)
      .select(LedgerEntrySelectColumns.calendarExpense)
      .eq("book_id", bookId)
      .eq("entry_type", "expense")
      .gte("occurred_on", start)
      .lte("occurred_on", end)
      .order("id")
      .limit(pageSize);
    if (cursor) query.gt("id", cursor);
    const { data, error } = await query.abortSignal(signal).returns<ExpenseRow[]>();
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data) {
      const date = parseIsoDate(row.occurred_on);
      const key = getMonthKey(date);
      const day = date.getDate();
      const totals = months.get(key) ?? new Map<number, number>();
      totals.set(day, (totals.get(day) ?? 0) + Number(row.amount));
      months.set(key, totals);
    }
    if (data.length < pageSize) break;
    cursor = data[data.length - 1].id;
  }
  return new Map(Array.from(months, ([key, totals]) => [key, rankDailyExpenses(totals)]));
}
