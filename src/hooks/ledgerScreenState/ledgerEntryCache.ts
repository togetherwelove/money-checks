import type { LedgerEntry } from "../../types/ledger";
import { addMonths, getMonthKey, parseIsoDate } from "../../utils/calendar";
import { compareLedgerEntriesByDisplayOrder } from "../../utils/ledgerEntryOrdering";
import { buildSelectedMonthSummaryRangeForMonth } from "../../utils/calendarSummaryRange";
import { getTrendMonths } from "../../utils/monthlyInsights";
import { removeRealtimeLedgerEntry, upsertRealtimeLedgerEntry } from "./realtimeEntryUpdates";

export type LedgerEntryCache = Record<string, LedgerEntry[]>;
const CALENDAR_PAGE_PRELOAD_MONTH_OFFSETS = [0] as const;
const CALENDAR_BACKGROUND_PRELOAD_MONTH_OFFSETS = [-1, 1] as const;
const CALENDAR_VISIBLE_WINDOW_OFFSETS = [-1, 0, 1] as const;

function getVisibleWindowMonthKeys(visibleMonth: Date): string[] {
  return getVisibleWindowMonths(visibleMonth).map((month) => getMonthKey(month));
}

export function getVisibleWindowMonths(visibleMonth: Date): Date[] {
  return CALENDAR_VISIBLE_WINDOW_OFFSETS.map((monthOffset) => addMonths(visibleMonth, monthOffset));
}

export function getCalendarPagePreloadMonths(visibleMonth: Date): Date[] {
  return CALENDAR_PAGE_PRELOAD_MONTH_OFFSETS.map((monthOffset) =>
    addMonths(visibleMonth, monthOffset),
  );
}

export function getCalendarBackgroundPreloadMonths(visibleMonth: Date): Date[] {
  return CALENDAR_BACKGROUND_PRELOAD_MONTH_OFFSETS.map((monthOffset) =>
    addMonths(visibleMonth, monthOffset),
  );
}

export function getChartTrendPreloadMonths(visibleMonth: Date, baseDay?: number | null): Date[] {
  const months = getTrendMonths(visibleMonth);
  // A custom period can start one calendar month before its label.
  if (baseDay) {
    const first = parseIsoDate(
      buildSelectedMonthSummaryRangeForMonth(months[0], baseDay).startDate,
    );
    if (getMonthKey(first) !== getMonthKey(months[0])) months.unshift(first);
  }
  months.push(addMonths(visibleMonth, 1));
  return months;
}

export function getMonthEntries(entryCache: LedgerEntryCache, month: Date): LedgerEntry[] {
  return entryCache[getMonthKey(month)] ?? [];
}

export function getVisibleWindowEntries(
  entryCache: LedgerEntryCache,
  visibleMonth: Date,
): LedgerEntry[] {
  return getVisibleWindowMonthKeys(visibleMonth)
    .flatMap((monthKey) => entryCache[monthKey] ?? [])
    .sort(compareLedgerEntriesByDisplayOrder);
}

export function hasCachedMonth(entryCache: LedgerEntryCache, month: Date): boolean {
  return getMonthKey(month) in entryCache;
}

// Month arrays are immutable. Replacing a month releases its lazily built index.
const monthIndexes = new WeakMap<LedgerEntry[], Map<string, LedgerEntry>>();
function indexMonth(rows: LedgerEntry[]) {
  let index = monthIndexes.get(rows);
  if (!index) {
    index = new Map(rows.map((row) => [row.id, row]));
    monthIndexes.set(rows, index);
  }
  return index;
}

export function findCachedEntry(cache: LedgerEntryCache, id: string) {
  for (const rows of Object.values(cache)) {
    const match = indexMonth(rows).get(id);
    if (match) return match;
  }
}

export function setMonthEntriesInCache(
  entryCache: LedgerEntryCache,
  month: Date,
  nextEntries: LedgerEntry[],
): LedgerEntryCache {
  return {
    ...entryCache,
    [getMonthKey(month)]: [...nextEntries].sort(compareLedgerEntriesByDisplayOrder),
  };
}

export function replaceVisibleWindowEntries(
  entryCache: LedgerEntryCache,
  visibleMonth: Date,
  nextEntries: LedgerEntry[],
): LedgerEntryCache {
  const nextCache = { ...entryCache };
  const grouped = new Map<string, LedgerEntry[]>();
  for (const key of getVisibleWindowMonthKeys(visibleMonth)) {
    if (key in entryCache) grouped.set(key, []);
  }
  for (const entry of nextEntries) {
    const key = getMonthKey(parseIsoDate(entry.date));
    // One installment does not make an unseen month complete.
    if (!(key in entryCache)) continue;
    const rows = grouped.get(key);
    if (rows) rows.push(entry);
    else nextCache[key] = upsertRealtimeLedgerEntry(nextCache[key], entry);
  }
  for (const [key, rows] of grouped) nextCache[key] = rows.sort(compareLedgerEntriesByDisplayOrder);
  return nextCache;
}

export function upsertEntryInCachedMonth(
  entryCache: LedgerEntryCache,
  nextEntry: LedgerEntry,
): LedgerEntryCache {
  const monthKey = getMonthKey(parseIsoDate(nextEntry.date));
  if (!(monthKey in entryCache)) {
    return entryCache;
  }

  return {
    ...entryCache,
    [monthKey]: upsertRealtimeLedgerEntry(entryCache[monthKey] ?? [], nextEntry),
  };
}

export function removeEntryFromCache(
  entryCache: LedgerEntryCache,
  entryId: string,
): LedgerEntryCache {
  for (const [monthKey, entries] of Object.entries(entryCache)) {
    if (indexMonth(entries).has(entryId)) {
      return { ...entryCache, [monthKey]: removeRealtimeLedgerEntry(entries, entryId) };
    }
  }
  return entryCache;
}
