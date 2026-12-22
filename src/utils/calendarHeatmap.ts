import {
  CalendarExpenseHighlightLimit,
  CalendarHeatmapLevelCount,
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
  type ExpenseMarker,
} from "../constants/calendarHeatmap";
import type { CalendarDay } from "../types/ledger";

export type DailyExpenses = ReadonlyMap<number, number>;
export type YearExpenses = ReadonlyMap<string, DailyExpenses>;

export function collectDailyExpenses(days: readonly CalendarDay[]): DailyExpenses {
  const expenses = new Map<number, number>();
  for (const day of days) {
    if (day.isCurrentMonth && day.expense > 0) expenses.set(Number(day.dayNumber), day.expense);
  }
  return expenses;
}

export function buildMonthHeatmap(
  expenses: DailyExpenses,
  mode: CalendarHeatmapMode,
): ReadonlyMap<number, ExpenseMarker> {
  const markers = new Map<number, ExpenseMarker>();
  if (mode === CalendarHeatmapModes.off) return markers;
  const days = Array.from(expenses).filter(([, amount]) => Number.isFinite(amount) && amount > 0);
  if (mode === CalendarHeatmapModes.highlight) {
    // Break ties by date so the annual and monthly calendars highlight the same days.
    days.sort(([dayA, a], [dayB, b]) => b - a || dayA - dayB);
    for (const [day] of days.slice(0, CalendarExpenseHighlightLimit)) markers.set(day, mode);
    return markers;
  }

  // Rank distinct totals within this month. Ties share a shade, and only maxima get the last one.
  const totals = [...new Set(days.map(([, amount]) => amount))].sort((a, b) => a - b);
  const lastRank = totals.length - 1;
  for (const [day, amount] of days) {
    const rank = lastRank === 0 ? 1 : totals.indexOf(amount) / lastRank;
    markers.set(day, 1 + Math.floor(rank * (CalendarHeatmapLevelCount - 1)));
  }
  return markers;
}
