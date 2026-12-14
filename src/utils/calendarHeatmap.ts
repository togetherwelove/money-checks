import { getCalendarDayUi } from "../constants/calendarDay";
import { createThemeValue } from "../lib/appTheme";
import type { CalendarDay } from "../types/ledger";

export type MonthHeatmap = ReadonlyMap<number, number>;
export type YearHeatmap = ReadonlyMap<string, MonthHeatmap>;

const getExpenseStyles = createThemeValue(() =>
  getCalendarDayUi().heatmapBackgroundColors.expense.map((backgroundColor) => ({
    backgroundColor,
  })),
);

export function getExpenseHeatmapStyle(level?: number) {
  return level ? getExpenseStyles()[level - 1] : null;
}

export function buildMonthHeatmap(days: readonly CalendarDay[]): MonthHeatmap {
  const expenses = new Map<number, number>();
  for (const day of days) {
    if (day.isCurrentMonth && day.expense > 0) expenses.set(Number(day.dayNumber), day.expense);
  }
  return rankDailyExpenses(expenses);
}

// Rank distinct daily totals within a single month so ties always share a shade.
export function rankDailyExpenses(expenses: ReadonlyMap<number, number>): MonthHeatmap {
  const totals = [...new Set(expenses.values())].filter((value) => value > 0).sort((a, b) => a - b);
  const { heatmapLevelThresholds, heatmapBackgroundColors } = getCalendarDayUi();
  const levels = new Map<number, number>();
  for (const [day, amount] of expenses) {
    if (amount <= 0) continue;
    const ratio = totals.length === 1 ? 1 : totals.indexOf(amount) / (totals.length - 1);
    const index = heatmapLevelThresholds.findIndex((threshold) => ratio <= threshold);
    levels.set(day, index < 0 ? heatmapBackgroundColors.expense.length : index + 1);
  }
  return levels;
}
