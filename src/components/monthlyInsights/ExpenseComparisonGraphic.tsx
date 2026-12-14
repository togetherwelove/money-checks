import { useId, useState } from "react";
import { Animated, StyleSheet, View } from "react-native";
import Svg, { ClipPath, Defs, G, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import {
  ExpenseComparisonMotion as Motion,
  ExpenseMountainLayout as Ui,
  getExpenseComparisonColors,
} from "../../constants/monthlyInsightCharts";
import { useExpenseChartReveal } from "../../hooks/useExpenseChartReveal";
import type { ComparisonColor } from "../../types/expenseComparison";
import type { ExpenseComparisonChart } from "../../utils/expenseComparisonChart";

const AnimatedRect = Animated.createAnimatedComponent(Rect);
const AnimatedGroup = Animated.createAnimatedComponent(G);
const AnimatedPath = Animated.createAnimatedComponent(Path);

const endpointSpace = 2 * (Ui.endpointRadius + Ui.endpointGap);

// Reserve the same screen-space gap at both ends, even when the SVG scales unevenly.
function viewBoxSpan(span: number, size: number) {
  const plotSpan = span - 2 * Ui.inset;
  return Math.max(span, (plotSpan * size) / (size - endpointSpace));
}

export function ExpenseComparisonGraphic({
  chart,
  isActive,
  zoom,
  currentColor = getExpenseComparisonColors().current,
}: {
  chart: ExpenseComparisonChart;
  isActive: boolean;
  currentColor?: ComparisonColor;
  zoom?: Animated.Value;
}) {
  const clipId = `expense-reveal-${useId().replace(/:/g, "")}`;
  const gradientId = `${clipId}-previous-fill`;
  const plotId = `${clipId}-plot`;
  const interpolate = (from: number, to: number) =>
    zoom?.interpolate({
      inputRange: [Motion.full, Motion.matched],
      outputRange: [from, to],
    }) ?? from;
  const progress = useExpenseChartReveal(chart.animationKey, isActive && Boolean(chart.endpoint));
  const clipWidth = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, (chart.endpoint?.x ?? 0) - chart.revealStart],
  });
  const markerOpacity = progress.interpolate({
    inputRange: [0, Ui.endpointRevealStart, 1],
    outputRange: [0, 0, 1],
  });
  const colors = getExpenseComparisonColors();
  // Keep the curve and marker in the same coordinate system without resizing the card.
  const [{ width, height }, setSize] = useState({ width: 0, height: 0 });
  const hasRoomForEndpoint = width > endpointSpace && height > endpointSpace;
  const viewBoxWidth = hasRoomForEndpoint ? viewBoxSpan(Ui.width, width) : Ui.width;
  const viewBoxHeight = hasRoomForEndpoint ? viewBoxSpan(Ui.height, height) : Ui.height;
  const viewBoxLeft = (Ui.width - viewBoxWidth) / 2;
  const viewBoxTop = (Ui.height - viewBoxHeight) / 2;
  const markerLeft = (x: number) => ((x - viewBoxLeft) * width) / viewBoxWidth - Ui.endpointRadius;

  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={({ nativeEvent }) => setSize(nativeEvent.layout)}
    >
      <Svg
        style={StyleSheet.absoluteFill}
        width="100%"
        height="100%"
        viewBox={`${viewBoxLeft} ${viewBoxTop} ${viewBoxWidth} ${viewBoxHeight}`}
        preserveAspectRatio="none"
        accessible={false}
      >
        <Defs>
          <ClipPath id={clipId}>
            <AnimatedRect x={chart.revealStart} y={0} width={clipWidth} height={Ui.height} />
          </ClipPath>
          <LinearGradient id={gradientId} x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={colors.previous} stopOpacity={Ui.previousOpacity} />
            <Stop offset="100%" stopColor={colors.previous} stopOpacity={0} />
          </LinearGradient>
          <ClipPath id={plotId}>
            <Rect x={Ui.inset} y={0} width={Ui.width - Ui.inset * 2} height={Ui.height} />
          </ClipPath>
        </Defs>
        <G clipPath={`url(#${plotId})`}>
          <AnimatedGroup
            scaleX={interpolate(1, chart.scaleX)}
            translateX={interpolate(0, chart.translateX)}
          >
            <Path d={chart.previous.area} fill={`url(#${gradientId})`} />
            <Path
              d={chart.previous.line}
              fill="none"
              stroke={colors.previous}
              strokeWidth={Ui.lineWidth}
              vectorEffect="non-scaling-stroke"
              strokeLinecap="round"
            />
            <G clipPath={`url(#${clipId})`}>
              <AnimatedPath
                d={chart.current.line}
                fill="none"
                stroke={currentColor}
                strokeWidth={Ui.lineWidth}
                vectorEffect="non-scaling-stroke"
                strokeLinecap="round"
              />
            </G>
          </AnimatedGroup>
        </G>
      </Svg>
      {/* Keep the complete dot outside the SVG's reveal and zoom clipping regions. */}
      {chart.endpoint && hasRoomForEndpoint ? (
        <Animated.View
          accessible={false}
          style={[
            styles.endpoint,
            {
              backgroundColor: currentColor,
              opacity: markerOpacity,
              transform: [
                {
                  translateX: interpolate(
                    markerLeft(chart.endpoint.x),
                    markerLeft(Ui.width - Ui.inset),
                  ),
                },
                {
                  translateY:
                    ((chart.endpoint.y - viewBoxTop) * height) / viewBoxHeight - Ui.endpointRadius,
                },
              ],
            },
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  endpoint: {
    position: "absolute",
    left: 0,
    top: 0,
    width: Ui.endpointRadius * 2,
    height: Ui.endpointRadius * 2,
    borderRadius: Ui.endpointRadius,
  },
});
