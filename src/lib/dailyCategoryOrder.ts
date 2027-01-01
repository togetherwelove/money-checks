import { getMonthKey, toIsoDate } from "../utils/calendar";
import type { AppStorage } from "./appStorage.shared";
import {
  type CategoryHistory,
  countCategoryUses,
  dailyOrderKey,
  prefersFrequentCategories,
} from "./categoryFrequency";

type Counts = ReturnType<typeof countCategoryUses>;
type Order = { counts: Counts; save?: () => void };
type Scopes = Record<string, { expense: unknown; income: unknown }>;

function readScopes(storage: AppStorage, key: string, day: string): Scopes {
  try {
    const raw = storage.getItem(key);
    const saved = raw && JSON.parse(raw);
    if (
      saved?.day === day &&
      saved.scopes &&
      typeof saved.scopes === "object" &&
      !Array.isArray(saved.scopes)
    ) {
      return saved.scopes;
    }
  } catch {
    // The order is optional. A broken snapshot must never block entry.
  }
  return {};
}

function restore(value: unknown) {
  if (
    !Array.isArray(value) ||
    !value.every(
      (pair) =>
        Array.isArray(pair) &&
        typeof pair[0] === "string" &&
        Number.isSafeInteger(pair[1]) &&
        pair[1] > 0,
    )
  )
    return null;
  return new Map<string, number>(value);
}

// Keep one local calendar day per account. Never retain ledger rows, amounts or notes.
export function dailyCategoryOrder(
  storage: AppStorage,
  userId: string,
  bookId: string | null,
  history?: CategoryHistory,
  now = new Date(),
): Order | null {
  if (!bookId || !history || !prefersFrequentCategories(storage, userId)) return null;
  const key = dailyOrderKey(userId);
  const day = toIsoDate(now);
  const scope = `${encodeURIComponent(bookId)}:${getMonthKey(history.visibleMonth)}`;
  const cached = readScopes(storage, key, day)[scope];
  if (cached) {
    const expense = restore(cached.expense);
    const income = restore(cached.income);
    if (expense && income) return { counts: { expense, income } };
  }
  if (!history.isCategoryHistoryReady) return null;
  const counts = countCategoryUses(history, userId);
  return {
    counts,
    save() {
      const scopes = readScopes(storage, key, day);
      scopes[scope] = { expense: [...counts.expense], income: [...counts.income] };
      try {
        storage.setItem(key, JSON.stringify({ day, scopes }));
      } catch {
        // Keep the in-memory order until this sheet closes even if storage is full.
      }
    },
  };
}
