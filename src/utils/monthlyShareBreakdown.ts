import type { ReportCategory } from "../constants/allEntries";
import {
  MonthlyInsightChartCopy as Copy,
  MonthlyInsightChartLayout,
} from "../constants/monthlyInsightCharts";
import type { MonthlyCategoryBreakdown, MonthlyMemberBreakdown } from "../types/ledger";

export type ShareRow = {
  key: string;
  label: string;
  amount: number;
  filters: ReportCategory[];
  children?: ShareRow[];
};

export function monthlyShareBreakdown(
  categories: readonly MonthlyCategoryBreakdown[],
  members: readonly MonthlyMemberBreakdown[],
  byMember: boolean,
) {
  function row(id: string, label: string, amount: number): ShareRow {
    return {
      key: id ? `id:${id}` : `label:${label}`,
      label,
      amount,
      filters: id ? [{ id, label }] : [],
    };
  }

  const ranked = (
    byMember
      ? members.map(({ memberKey, memberName, amount }) => row(memberKey, memberName, amount))
      : categories.map(({ categoryId, category, amount }) => row(categoryId, category, amount))
  )
    .filter((item) => item.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  const total = ranked.reduce((sum, item) => sum + item.amount, 0);
  // The chart always uses the top-level rows, even while the legend is expanded.
  const children = ranked.splice(MonthlyInsightChartLayout.shareItemLimit);
  if (children.length) {
    ranked.push({
      key: "other",
      label: Copy.otherShare,
      amount: children.reduce((sum, item) => sum + item.amount, 0),
      filters: children.every((item) => item.filters.length)
        ? children.flatMap((item) => item.filters)
        : [],
      children,
    });
  }
  return { rows: ranked, total };
}
