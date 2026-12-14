import { useMemo } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { ExpenseComparisonMotion as Motion } from "../../constants/monthlyInsightCharts";
import { AppTextBreakProps } from "../../constants/textLayout";
import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { createThemeValue } from "../../lib/appTheme";
import type { ExpenseCaption } from "../../utils/expenseComparisonCaption";

export function renderExpenseCaption({ prefix, amount, suffix }: ExpenseCaption, color: string) {
  const styles = getStyles();
  return (
    <Text {...AppTextBreakProps} style={styles.caption}>
      {prefix}
      {amount ? <Text style={[styles.difference, { color }]}>{amount}</Text> : null}
      {suffix}
    </Text>
  );
}

export function ExpenseComparisonCaption({
  full,
  matched,
  progress,
  fullColor,
  matchedColor,
}: {
  full: ExpenseCaption;
  matched: ExpenseCaption;
  progress: Animated.Value;
  fullColor: string;
  matchedColor: string;
}) {
  const styles = getStyles();
  const opacity = useMemo(() => {
    const inputRange = [Motion.full, Motion.captionMidpoint, Motion.matched];
    return {
      full: progress.interpolate({ inputRange, outputRange: [1, 0, 0] }),
      matched: progress.interpolate({ inputRange, outputRange: [0, 0, 1] }),
    };
  }, [progress]);
  return (
    <View style={styles.layers}>
      <Animated.View style={[styles.layer, { opacity: opacity.full }]}>
        {renderExpenseCaption(full, fullColor)}
      </Animated.View>
      <Animated.View style={[styles.layer, styles.overlay, { opacity: opacity.matched }]}>
        {renderExpenseCaption(matched, matchedColor)}
      </Animated.View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    // Both sentences share an origin and the taller one always determines the row height.
    layers: { flexDirection: "row", alignItems: "flex-start" },
    layer: { width: "100%", flexShrink: 0 },
    overlay: { marginStart: "-100%" },
    caption: {
      textAlign: "left",
      includeFontPadding: false,
      color: getAppColors().text,
      fontSize: AppFontSize.label,
      lineHeight: AppLineHeight.label,
    },
    difference: { fontWeight: "800", fontVariant: ["tabular-nums"] },
  }),
);
