import { useMemo, useState } from "react";
import { StyleSheet, Switch, Text, View } from "react-native";
import { getCashflowTotalStyles } from "../../constants/cashflowTotalStyles";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import {
  MonthlyComparisonLayout as Ui,
  MonthlyInsightChartCopy as Copy,
} from "../../constants/monthlyInsightCharts";
import { OneLineTextFitProps } from "../../constants/textLayout";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import type { MonthlyComparisonMetric } from "../../types/ledger";
import type { DailyExpenseComparison } from "../../types/expenseComparison";
import { formatCurrency, formatEntryMetaDate, toIsoDate } from "../../utils/calendar";
import { getExpenseComparisonThroughDate } from "../../utils/expenseComparisonChart";
import { ExpenseComparisonMountain } from "./ExpenseComparisonMountain";
import { ExpenseComparisonLegend } from "./ExpenseComparisonLegend";

export function MonthlyCashflowSummary({
  expense,
  previousPeriod,
  dailyExpenseComparison,
  isActive = true,
}: {
  expense: MonthlyComparisonMetric;
  previousPeriod?: string;
  dailyExpenseComparison?: DailyExpenseComparison;
  isActive?: boolean;
}) {
  useAppTheme();
  const styles = getStyles();
  const [matchElapsedDays, setMatchElapsedDays] = useState(false);
  const today = toIsoDate(new Date());
  const dailyComparison = useMemo(
    () =>
      dailyExpenseComparison?.current.length
        ? getExpenseComparisonThroughDate(dailyExpenseComparison, today, matchElapsedDays)
        : undefined,
    [dailyExpenseComparison, today, matchElapsedDays],
  );
  const comparison = dailyComparison ?? expense;
  const series = dailyComparison?.series ?? dailyExpenseComparison;
  const isFuturePeriod = dailyComparison?.current.length === 0;
  const inProgress =
    dailyComparison &&
    !isFuturePeriod &&
    dailyComparison.current.length !== dailyExpenseComparison?.current.length;
  const compareWithTotal = inProgress && !dailyComparison.matchedDays;
  const comparisonLabel = dailyComparison?.matchedDays
    ? previousPeriod === Copy.previousMonth
      ? Copy.matchedMonth
      : Copy.matchedPeriod(dailyComparison.current.length)
    : previousPeriod;
  const matchLabel = dailyComparison?.canMatchDays
    ? Copy.matchDaysLabel(
        formatEntryMetaDate(dailyComparison.series.previous[0].date),
        formatEntryMetaDate(
          dailyComparison.series.previous[dailyComparison.current.length - 1].date,
        ),
      )
    : undefined;
  const colors = getAppColors();
  const currentColor = comparison.direction === "decrease" ? colors.income : colors.expense;

  return (
    <View style={styles.section}>
      {previousPeriod && comparisonLabel ? (
        <View style={styles.comparison}>
          <View style={styles.comparisonCopy}>
            <Text style={styles.comparisonText}>
              {inProgress
                ? Copy.expenseThroughToday(formatCurrency(comparison.currentAmount))
                : null}
              {isFuturePeriod ? (
                Copy.futureExpenseComparison
              ) : comparison.previousAmount === 0 ? (
                Copy.noPreviousExpense(comparisonLabel)
              ) : comparison.direction === "same" ? (
                Copy.sameExpense(comparisonLabel, compareWithTotal)
              ) : (
                <>
                  {`${Copy.expenseComparisonPrefix(comparisonLabel, compareWithTotal)}\n`}
                  <Text style={[styles.difference, { color: currentColor }]}>
                    {formatCurrency(comparison.deltaAmount)}
                  </Text>
                  {comparison.direction === "decrease" ? Copy.lowerExpense : Copy.higherExpense}
                </>
              )}
            </Text>
            {series ? (
              <ExpenseComparisonLegend
                currentColor={currentColor}
                previousPeriod={previousPeriod}
                comparison={series}
              />
            ) : null}
          </View>
          {series ? (
            <ExpenseComparisonMountain
              comparison={series}
              isActive={isActive}
              currentColor={currentColor}
            />
          ) : null}
          {matchLabel ? (
            <View style={styles.matchDays}>
              <Text style={styles.matchLabel}>{matchLabel}</Text>
              <Switch
                {...getSwitchAppearance()}
                accessibilityLabel={matchLabel}
                accessibilityHint={Copy.matchDaysHint}
                value={matchElapsedDays}
                onValueChange={setMatchElapsedDays}
              />
            </View>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function MonthlyCashflowTotals({ expense, income }: { expense: number; income: number }) {
  useAppTheme();
  const styles = getCashflowTotalStyles();
  const colors = getAppColors();
  return (
    <View style={styles.totalsCard}>
      <View style={styles.totalRow}>
        <View style={styles.totalColumn}>
          <Text style={styles.totalLabel}>{Copy.expenseLabel}</Text>
          <Text {...OneLineTextFitProps} style={[styles.totalAmount, { color: colors.expense }]}>
            {formatCurrency(expense)}
          </Text>
        </View>
        <View style={styles.totalColumn}>
          <Text style={styles.totalLabel}>{Copy.incomeLabel}</Text>
          <Text {...OneLineTextFitProps} style={[styles.totalAmount, { color: colors.income }]}>
            {formatCurrency(income)}
          </Text>
        </View>
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    section: { gap: AppLayout.cardGap },
    comparison: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: AppLayout.cardGap,
      padding: AppLayout.cardContentPadding,
      borderRadius: AppLayout.cardRadius,
      backgroundColor: getAppColors().surfaceMuted,
    },
    comparisonCopy: {
      flex: 1,
      minWidth: Ui.chartMinWidth,
      gap: AppLayout.cardGap,
    },
    matchDays: {
      width: "100%",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: AppLayout.cardGap,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: getAppColors().border,
      paddingTop: AppLayout.cardGap,
    },
    matchLabel: {
      flexShrink: 1,
      fontSize: AppFontSize.body,
      color: getAppColors().text,
    },
    comparisonText: {
      textAlign: "left",
      color: getAppColors().text,
      fontSize: AppFontSize.label,
      lineHeight: AppLineHeight.label,
    },
    difference: { fontWeight: "800" },
  }),
);
