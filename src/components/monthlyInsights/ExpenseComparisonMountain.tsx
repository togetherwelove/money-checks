import { useMemo } from "react";
import { useIsFocused } from "@react-navigation/native";
import { type Animated, StyleSheet, View } from "react-native";
import {
  ExpenseMountainLayout as Plot,
  MonthlyComparisonLayout as Ui,
} from "../../constants/monthlyInsightCharts";
import { useAppTheme } from "../../hooks/useAppTheme";
import type { ComparisonColor, DailyExpenseComparison } from "../../types/expenseComparison";
import { toIsoDate } from "../../utils/calendar";
import { buildExpenseComparisonChart } from "../../utils/expenseComparisonChart";
import { ExpenseComparisonGraphic } from "./ExpenseComparisonGraphic";

export function ExpenseComparisonMountain({
  comparison,
  isActive = true,
  currentColor,
  zoom,
}: {
  comparison: DailyExpenseComparison;
  isActive?: boolean;
  currentColor?: ComparisonColor;
  zoom?: Animated.Value;
}) {
  useAppTheme();
  const isFocused = useIsFocused();
  const today = toIsoDate(new Date());
  const chart = useMemo(() => buildExpenseComparisonChart(comparison, today), [comparison, today]);

  return (
    <View style={styles.chart}>
      <ExpenseComparisonGraphic
        chart={chart}
        isActive={isActive && isFocused}
        currentColor={currentColor}
        zoom={zoom}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Reserve the plot before the SVG is measured, independently of its zoom.
  chart: {
    flex: 1,
    minWidth: Ui.chartMinWidth,
    aspectRatio: 1 / Plot.heightToWidthRatio,
    minHeight: Plot.minimumHeight,
    maxHeight: Plot.height,
  },
});
