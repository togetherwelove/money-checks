import { useIsFocused } from "@react-navigation/native";
import { type ReactNode, useMemo } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import {
  MonthlyComparisonLayout as Ui,
  ExpenseComparisonMotion as Motion,
  MonthlyInsightChartCopy as Copy,
} from "../../constants/monthlyInsightCharts";
import { useAppTheme } from "../../hooks/useAppTheme";
import {
  type ExpenseComparisonZoom,
  useExpenseComparisonMotion,
} from "../../hooks/useExpenseComparisonMotion";
import { createThemeValue } from "../../lib/appTheme";
import type { MonthlyComparisonMetric } from "../../types/ledger";
import type { DailyExpenseComparison } from "../../types/expenseComparison";
import { toIsoDate } from "../../utils/calendar";
import { getExpenseComparisonThroughDate } from "../../utils/expenseComparisonChart";
import { type ExpenseCaption, getExpenseCaption } from "../../utils/expenseComparisonCaption";
import { ExpenseComparisonCaption, renderExpenseCaption } from "./ExpenseComparisonCaption";
import { ExpenseComparisonMountain } from "./ExpenseComparisonMountain";
import { ExpenseComparisonLegend, ExpenseZoomHint } from "./ExpenseComparisonLegend";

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
  const today = toIsoDate(new Date());
  const fullPeriod = useMemo(
    () =>
      dailyExpenseComparison?.current.length
        ? getExpenseComparisonThroughDate(dailyExpenseComparison, today)
        : undefined,
    [dailyExpenseComparison, today],
  );
  const matchedPeriod = useMemo(
    () =>
      fullPeriod?.canMatchDays
        ? getExpenseComparisonThroughDate(fullPeriod.series, today, true)
        : undefined,
    [fullPeriod, today],
  );

  if (!previousPeriod) return null;

  const comparison = fullPeriod ?? expense;
  const series = fullPeriod?.series ?? dailyExpenseComparison;
  const full = getExpenseCaption(
    comparison,
    previousPeriod,
    false,
    fullPeriod?.current.length === 0,
  );
  const matched = matchedPeriod && getExpenseCaption(matchedPeriod, previousPeriod, true);
  const colors = getAppColors();
  const colorFor = (metric: MonthlyComparisonMetric) =>
    metric.direction === "decrease" ? colors.income : colors.expense;
  const fullColor = colorFor(comparison);
  const matchedColor = matchedPeriod ? colorFor(matchedPeriod) : fullColor;

  const renderComparison = (zoom?: ExpenseComparisonZoom) => {
    const currentColor =
      zoom && matchedColor !== fullColor
        ? zoom.progress.interpolate({
            inputRange: [Motion.full, Motion.matched],
            outputRange: [fullColor, matchedColor],
          })
        : fullColor;

    return (
      <View
        style={styles.content}
        pointerEvents={zoom ? "none" : "auto"}
        accessibilityElementsHidden={!!zoom}
        importantForAccessibility={zoom ? "no-hide-descendants" : "auto"}
      >
        <View style={styles.comparison}>
          <View style={styles.comparisonCopy}>
            {zoom && matched ? (
              <ExpenseComparisonCaption
                full={full}
                matched={matched}
                progress={zoom.progress}
                fullColor={fullColor}
                matchedColor={matchedColor}
              />
            ) : (
              renderExpenseCaption(full, fullColor)
            )}
          </View>
          {series ? (
            <ExpenseComparisonMountain
              comparison={series}
              isActive={isActive}
              currentColor={currentColor}
              zoom={zoom?.progress}
            />
          ) : null}
        </View>
        {series ? (
          <View style={styles.footer}>
            <ExpenseComparisonLegend
              currentColor={currentColor}
              previousPeriod={previousPeriod}
              comparison={series}
            />
            {zoom ? <ExpenseZoomHint expanded={zoom.expanded} /> : null}
          </View>
        ) : null}
      </View>
    );
  };

  if (!matchedPeriod || !matched) return <View style={styles.card}>{renderComparison()}</View>;
  return (
    <ZoomableComparison
      key={matchedPeriod.current[0].date}
      isActive={isActive}
      full={full}
      matched={matched}
    >
      {renderComparison}
    </ZoomableComparison>
  );
}

function ZoomableComparison({
  isActive,
  full,
  matched,
  children,
}: {
  isActive: boolean;
  full: ExpenseCaption;
  matched: ExpenseCaption;
  children: (zoom: ExpenseComparisonZoom) => ReactNode;
}) {
  const styles = getStyles();
  const isFocused = useIsFocused();
  const active = isActive && isFocused;
  const zoom = useExpenseComparisonMotion(active);
  const { prefix, amount, suffix } = zoom.expanded ? matched : full;
  const period = zoom.expanded ? Copy.matchDaysLabel : Copy.fullPeriodLabel;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={Copy.comparisonGraph}
      accessibilityValue={{ text: `${period}, ${prefix.trimEnd()} ${amount}${suffix}`.trimEnd() }}
      accessibilityState={{ expanded: zoom.expanded, disabled: !active }}
      accessibilityHint={zoom.expanded ? Copy.fullPeriodHint : Copy.matchDaysHint}
      disabled={!active}
      onPress={zoom.toggleZoom}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      {children(zoom)}
    </Pressable>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    card: {
      borderRadius: AppLayout.cardRadius,
      backgroundColor: getAppColors().surfaceMuted,
      overflow: "hidden",
    },
    pressed: { backgroundColor: getAppColors().surfaceStrong },
    content: { padding: AppLayout.cardContentPadding, gap: AppLayout.compactGap },
    comparison: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: AppLayout.cardGap,
    },
    comparisonCopy: {
      flex: 1,
      minWidth: Ui.chartMinWidth,
    },
    footer: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: AppLayout.cardGap,
    },
  }),
);
