import { createThemeValue } from "../lib/appTheme";
import { tutorialTargets } from "../lib/tutorialTargets";
import { useAppTheme } from "../hooks/useAppTheme";
import { StyleSheet, View } from "react-native";

import { AppLayout } from "../constants/layout";
import type { OpenReportCategoryEntries, OpenReportMemberEntries } from "../constants/allEntries";
import { getAppColors } from "../constants/colors";
import { MonthlyInsightChartCopy } from "../constants/monthlyInsightCharts";
import type { MonthlyInsights } from "../types/ledger";
import { MonthlyCashflowSummary } from "./monthlyInsights/MonthlyCashflowSummary";
import { MonthlyShareBreakdown } from "./monthlyInsights/MonthlyShareBreakdown";
import { MonthlyTrendLineChart } from "./monthlyInsights/MonthlyTrendLineChart";

type MonthlyInsightsSectionProps = {
  insights: MonthlyInsights;
  scope?: "all" | "periodic";
  onOpenCategories?: OpenReportCategoryEntries;
  onOpenMembers?: OpenReportMemberEntries;
  isActive?: boolean;
};

export function MonthlyInsightsSection({
  insights,
  scope = "periodic",
  onOpenCategories,
  onOpenMembers,
  isActive = true,
}: MonthlyInsightsSectionProps) {
  const styles = getStyles();
  useAppTheme();
  const isCalendarMonth = insights.comparisonBasis === "month";

  return (
    <View {...(scope === "all" && isActive && tutorialTargets.chart)} style={styles.section}>
      {scope === "periodic" ? (
        <>
          <View {...(isActive && tutorialTargets.chart)}>
            <MonthlyTrendLineChart
              title={
                isCalendarMonth
                  ? MonthlyInsightChartCopy.trendTitle
                  : MonthlyInsightChartCopy.periodTrendTitle
              }
              trendMonths={insights.trendMonths}
            />
          </View>
          <MonthlyCashflowSummary
            dailyExpenseComparison={insights.dailyExpenseComparison}
            isActive={isActive}
            expense={insights.expenseComparison}
            previousPeriod={
              isCalendarMonth
                ? MonthlyInsightChartCopy.previousMonth
                : MonthlyInsightChartCopy.previousPeriod
            }
          />
        </>
      ) : null}
      <MonthlyShareBreakdown
        categories={insights.categoryExpenses}
        members={insights.memberExpenses}
        entryType="expense"
        onOpenCategories={onOpenCategories}
        onOpenMembers={onOpenMembers}
      />
      <View style={styles.divider} />
      <MonthlyShareBreakdown
        categories={insights.categoryIncomes}
        members={insights.memberIncomes}
        entryType="income"
        onOpenCategories={onOpenCategories}
        onOpenMembers={onOpenMembers}
      />
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: getAppColors().border,
    },
    section: {
      paddingHorizontal: AppLayout.screenPadding,
      gap: AppLayout.cardContentPadding,
    },
  }),
);
