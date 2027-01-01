import { CategoryFrequencyConfig as Config } from "../constants/categorySelector";
import type { CategoryDefinition } from "../types/category";
import type { LedgerEntry, LedgerEntryType } from "../types/ledger";
import { addMonths, getMonthKey } from "../utils/calendar";
import type { AppStorage } from "./appStorage.shared";

type CategoryUse = Pick<
  LedgerEntry,
  "authorId" | "categoryId" | "date" | "id" | "installmentGroupId" | "type"
>;

export type CategoryHistory = {
  isCategoryHistoryReady: boolean;
  entries: readonly CategoryUse[];
  visibleMonth: Date;
};

function preferenceKey(userId: string) {
  return `${Config.storagePrefix}:${encodeURIComponent(userId)}`;
}

export function dailyOrderKey(userId: string) {
  return `${Config.dailyStoragePrefix}:${encodeURIComponent(userId)}`;
}

export function prefersFrequentCategories(storage: AppStorage, userId: string) {
  try {
    return !!userId && storage.getItem(preferenceKey(userId)) === Config.enabled;
  } catch {
    // The preference should never block opening the entry sheet.
    return false;
  }
}

export function setFrequentCategories(storage: AppStorage, userId: string, enabled: boolean) {
  const key = preferenceKey(userId);
  if (enabled) storage.setItem(key, Config.enabled);
  else {
    storage.removeItem(dailyOrderKey(userId));
    storage.removeItem(key);
  }
}

// The calendar already loads the active book and its adjacent months. Exclude the next month.
export function countCategoryUses({ entries, visibleMonth }: CategoryHistory, userId: string) {
  const current = getMonthKey(visibleMonth);
  const previous = getMonthKey(addMonths(visibleMonth, Config.previousMonthOffset));
  const counts: Record<LedgerEntryType, Map<string, number>> = {
    expense: new Map(),
    income: new Map(),
  };
  const counted = new Set<string>();
  for (const entry of entries) {
    if (!userId || entry.authorId !== userId || !entry.categoryId) continue;
    if (!entry.date.startsWith(current) && !entry.date.startsWith(previous)) continue;
    const id = entry.installmentGroupId || entry.id;
    if (counted.has(id)) continue;
    counted.add(id);
    const byCategory = counts[entry.type];
    byCategory.set(entry.categoryId, (byCategory.get(entry.categoryId) ?? 0) + 1);
  }
  return counts;
}

export function orderByCategoryUse(
  categories: readonly CategoryDefinition[],
  counts?: ReadonlyMap<string, number>,
) {
  if (!counts?.size) return categories;
  // Stable sort keeps the user's custom ordering for ties, including unused categories.
  return [...categories].sort((a, b) => (counts.get(b.id) ?? 0) - (counts.get(a.id) ?? 0));
}
