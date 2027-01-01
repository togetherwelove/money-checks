import { memo, useMemo, useState } from "react";
import { StyleSheet, Text, type TextStyle } from "react-native";

import { ResponsiveLayout } from "../../constants/responsiveLayout";
import { AppTextScale, resolveTextScale } from "../../constants/textLayout";
import { CalendarAmountTypography } from "../../constants/typography";
import { calendarAmountLabels } from "../../utils/currency";

export function calendarAmountSizes(fontScale: number) {
  const scale = resolveTextScale(fontScale, AppTextScale.compact);
  const { fontSize, minimumFontSize, lineHeight } = CalendarAmountTypography;
  const maximum = Math.max(minimumFontSize, fontSize * scale);
  return Array.from({ length: Math.ceil(maximum - minimumFontSize) + 1 }, (_, index) => ({
    fontSize: Math.min(minimumFontSize + index, maximum),
    lineHeight: lineHeight * scale,
  }));
}

type AmountSizes = ReturnType<typeof calendarAmountSizes>;
type Measurements = {
  labels: string[];
  sizes: AmountSizes;
  weight: TextStyle["fontWeight"];
  widths: number[];
};

function fitAmount({ labels, sizes, widths }: Measurements, width: number) {
  // Each size has the same rows: exact won first, then progressively shorter labels.
  for (const [row, label] of labels.entries()) {
    for (let index = sizes.length - 1; index >= 0; index--) {
      if (widths[index * labels.length + row] <= width) return { label, size: sizes[index] };
    }
  }
  return { label: labels[labels.length - 1], size: sizes[0] };
}

export const CalendarAmountLine = memo(function CalendarAmountLine({
  amount,
  label,
  sizes,
  textStyle,
}: {
  amount: number;
  label: string;
  sizes: AmountSizes;
  textStyle: TextStyle;
}) {
  const labels = useMemo(() => calendarAmountLabels(amount, label), [amount, label]);
  const [width, setWidth] = useState(0);
  const [metrics, setMetrics] = useState<Measurements>();
  const normal = sizes[sizes.length - 1];
  if (!label) {
    return (
      <Text
        allowFontScaling={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.amount, normal]}
      >
        {" "}
      </Text>
    );
  }

  const weight = textStyle.fontWeight;
  const measured =
    metrics?.labels === labels && metrics.sizes === sizes && metrics.weight === weight;
  const fit = measured && width > 0 ? fitAmount(metrics, width) : undefined;
  const samples = measured ? "" : labels.join("\n");
  return (
    <>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
        style={[styles.amount, textStyle, fit?.size ?? normal]}
      >
        {fit?.label ?? label}
      </Text>
      {!measured && (
        <Text
          allowFontScaling={false}
          accessible={false}
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          pointerEvents="none"
          onTextLayout={({ nativeEvent: { lines } }) =>
            setMetrics({ labels, sizes, weight, widths: lines.map((line) => line.width) })
          }
          style={[styles.amount, styles.measure, weight && { fontWeight: weight }]}
        >
          {sizes.map((size, index) => (
            <Text key={size.fontSize} allowFontScaling={false} style={size}>
              {index ? "\n" : ""}
              {samples}
            </Text>
          ))}
        </Text>
      )}
    </>
  );
});

const styles = StyleSheet.create({
  amount: {
    width: "100%",
    includeFontPadding: false,
    textAlignVertical: "center",
    letterSpacing: -0.2,
    fontWeight: "600",
    textAlign: "center",
  },
  measure: {
    position: "absolute",
    // Measure unwrapped rows once. The visible amount provides the actual cell width.
    width: ResponsiveLayout.calendarMaxWidth,
    top: 0,
    opacity: 0,
  },
});
