import { MonthlyInsightChartCopy as Copy } from "../constants/monthlyInsightCharts";
import type { MonthlyComparisonMetric } from "../types/ledger";
import { formatCurrency } from "./calendar";

export type ExpenseCaption = { prefix: string; amount: string; suffix: string };

export function getExpenseCaption(
  comparison: MonthlyComparisonMetric,
  previousPeriod: string,
  matched = false,
  future = false,
): ExpenseCaption {
  const label = matched ? Copy.matchedPeriod : previousPeriod;
  const message = future
    ? Copy.futureExpenseComparison
    : comparison.previousAmount === 0
      ? Copy.noPreviousExpense(label)
      : comparison.direction === "same"
        ? Copy.sameExpense(previousPeriod, matched)
        : undefined;
  if (message) return { prefix: message, amount: "", suffix: "" };
  return {
    prefix: Copy.expenseComparisonPrefix(label),
    amount: formatCurrency(comparison.deltaAmount),
    suffix: comparison.direction === "decrease" ? Copy.lowerExpense : Copy.higherExpense,
  };
}
