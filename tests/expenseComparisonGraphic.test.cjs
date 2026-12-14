const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, currencyMock } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });
const markerStyle = (marker) => Object.assign({}, ...marker.props.style);

function createGraphicHarness() {
  let id = 0;
  let size = { width: 0, height: 0 };
  const activations = [];
  const load = modules({
    react: {
      useId: () => `:${id++}:`,
      useState: () => [
        size,
        (next) => {
          size = next;
        },
      ],
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Animated: { View: "AnimatedView", createAnimatedComponent: (type) => `Animated${type}` },
      View: "View",
      StyleSheet: { create: (styles) => styles, absoluteFill: { position: "absolute" } },
    },
    "react-native-svg": {
      __esModule: true,
      default: "Svg",
      ClipPath: "Clip",
      Defs: "Defs",
      LinearGradient: "LinearGradient",
      Stop: "Stop",
      G: "Group",
      Path: "Path",
      Rect: "Rect",
    },
    "src/hooks/useExpenseChartReveal.ts": {
      useExpenseChartReveal: (key, active) => {
        activations.push([key, active]);
        return { interpolate: (config) => config };
      },
    },
    "src/lib/currencyPreference.ts": currencyMock,
  });
  const { ExpenseComparisonGraphic } = load(
    "src/components/monthlyInsights/ExpenseComparisonGraphic.tsx",
  );
  const { buildExpenseComparisonChart } = load("src/utils/expenseComparisonChart.ts");
  return { load, ExpenseComparisonGraphic, buildExpenseComparisonChart, activations };
}

test("last month is fully visible while only the current curve is clipped and its endpoint marks today", () => {
  const { load, ExpenseComparisonGraphic, buildExpenseComparisonChart, activations } =
    createGraphicHarness();
  const { ExpenseMountainLayout: layout, getExpenseComparisonColors } = load(
    "src/constants/monthlyInsightCharts.ts",
  );
  const colors = getExpenseComparisonColors();
  const chart = buildExpenseComparisonChart(
    {
      current: [
        { date: "2026-11-01", amount: 10 },
        { date: "2026-11-02", amount: 30 },
        { date: "2026-11-03", amount: 99 },
      ],
      previous: [
        { date: "2026-10-01", amount: 20 },
        { date: "2026-10-02", amount: 40 },
        { date: "2026-10-03", amount: 60 },
      ],
    },
    "2026-11-02",
  );
  const beforeLayout = ExpenseComparisonGraphic({ chart, isActive: true });
  assert.equal(beforeLayout.type, "View");
  assert.equal(beforeLayout.props.pointerEvents, "none");
  assert.equal(beforeLayout.props.style.position, "absolute");
  assert.equal(beforeLayout.props.children[1], null);
  beforeLayout.props.onLayout({ nativeEvent: { layout: { width: 160, height: 72 } } });
  const first = ExpenseComparisonGraphic({ chart, isActive: true });
  const [svg, marker] = first.props.children;
  assert.equal(svg.type, "Svg");
  assert.equal(svg.props.width, "100%");
  assert.equal(svg.props.height, "100%");
  assert.equal(svg.props.children.length, 2);
  const [defs, plot] = svg.props.children;
  const [clip, gradient, bounds] = defs.props.children;
  const curves = plot.props.children;
  const [previousArea, previousLine, currentGroup] = curves.props.children;
  assert.equal(plot.props.clipPath, `url(#${bounds.props.id})`);
  assert.equal(curves.props.scaleX, 1);
  assert.equal(curves.props.translateX, 0);
  assert.equal(previousArea.props.d, chart.previous.area);
  assert.equal(previousArea.props.fill, `url(#${gradient.props.id})`);
  assert.equal(gradient.props.children[0].props.stopColor, colors.previous);
  assert.equal(gradient.props.children[1].props.stopOpacity, 0);
  assert.equal(previousArea.props.clipPath, undefined);
  assert.equal(previousLine.props.clipPath, undefined);
  assert.equal(previousLine.props.stroke, colors.previous);
  assert.equal(currentGroup.props.clipPath, `url(#${clip.props.id})`);
  assert.equal(currentGroup.props.children.type, "AnimatedPath");
  assert.equal(currentGroup.props.children.props.d, chart.current.line);
  assert.equal(currentGroup.props.children.props.fill, "none");
  assert.equal(currentGroup.props.children.props.stroke, colors.current);
  assert.equal(currentGroup.props.children.props.strokeWidth, previousLine.props.strokeWidth);
  assert.equal(previousLine.props.vectorEffect, "non-scaling-stroke");
  assert.equal(currentGroup.props.children.props.vectorEffect, "non-scaling-stroke");
  assert.notEqual(colors.current, colors.previous);
  assert.deepEqual(Array.from(clip.props.children.props.width.outputRange), [0, chart.endpoint.x]);
  assert.equal(marker.type, "AnimatedView");
  assert.equal(marker.props.accessible, false);
  const dot = markerStyle(marker);
  assert.equal(dot.position, "absolute");
  assert.equal(dot.backgroundColor, colors.current);
  assert.deepEqual(Array.from(dot.opacity.outputRange), [0, 0, 1]);
  const zoom = { interpolate: ({ outputRange: [from, to] }) => (from + to) / 2 };
  const currentColor = { animated: true };
  const halfway = ExpenseComparisonGraphic({ chart, isActive: true, zoom, currentColor });
  assert.equal(halfway.props.style, beforeLayout.props.style);
  const [zoomSvg, zoomMarker] = halfway.props.children;
  assert.equal(zoomSvg.props.viewBox, svg.props.viewBox);
  const [, zoomPlot] = zoomSvg.props.children;
  const group = zoomPlot.props.children.props;
  assert.equal(group.scaleX, 1.5);
  assert.equal(group.scaleX * layout.inset + group.translateX, layout.inset);
  assert.equal(group.children[2].props.children.props.d, chart.current.line);
  assert.equal(group.children[2].props.children.props.stroke, currentColor);
  const moving = markerStyle(zoomMarker);
  assert.ok(moving.transform[0].translateX > dot.transform[0].translateX);
  assert.equal(moving.transform[1].translateY, dot.transform[1].translateY);
  assert.equal(moving.width, dot.width);
  assert.equal(moving.height, dot.height);
  assert.equal(moving.backgroundColor, currentColor);
  assert.equal(activations[0][0], activations[2][0]);
  const second = ExpenseComparisonGraphic({ chart, isActive: false });
  const [secondDefs] = second.props.children[0].props.children;
  assert.notEqual(secondDefs.props.children[0].props.id, clip.props.id);
  assert.deepEqual(
    activations.map((call) => call[1]),
    [true, true, true, false],
  );
});

test("the native dot follows the curve outside SVG clipping on first-day and multi-day zooms", () => {
  const { load, ExpenseComparisonGraphic, buildExpenseComparisonChart } = createGraphicHarness();
  const { ExpenseMountainLayout: plot, MonthlyComparisonLayout: ui } = load(
    "src/constants/monthlyInsightCharts.ts",
  );
  const tolerance = 1e-6;
  const comparison = {
    current: [
      { date: "2026-11-01", amount: 0 },
      { date: "2026-11-02", amount: 100 },
      { date: "2026-11-03", amount: 100 },
    ],
    previous: [
      { date: "2026-10-01", amount: 10 },
      { date: "2026-10-02", amount: 30 },
      { date: "2026-10-03", amount: 50 },
    ],
  };
  for (const today of ["2026-11-01", "2026-11-02"]) {
    const chart = buildExpenseComparisonChart(comparison, today);
    const props = { chart, isActive: true };
    for (const [width, height] of [
      [ui.chartMinWidth, plot.minimumHeight],
      [160.5, 72.25],
      [plot.width, plot.height],
      [plot.width * 2, plot.height],
    ]) {
      ExpenseComparisonGraphic(props).props.onLayout({
        nativeEvent: { layout: { width, height } },
      });
      for (const fraction of [0, 0.5, 0.99, 1, 0.5, 0]) {
        const zoom = {
          interpolate: ({ outputRange: [from, to] }) => from + (to - from) * fraction,
        };
        const [svg, marker] = ExpenseComparisonGraphic({ ...props, zoom }).props.children;
        assert.equal(marker.type, "AnimatedView");
        const [left, top, spanX, spanY] = svg.props.viewBox.split(" ").map(Number);
        const [, curves] = svg.props.children;
        const dot = markerStyle(marker);
        const { scaleX, translateX } = curves.props.children.props;
        const curveX = ((chart.endpoint.x * scaleX + translateX - left) * width) / spanX;
        const curveY = ((chart.endpoint.y - top) * height) / spanY;
        const x = dot.left + dot.transform[0].translateX;
        const y = dot.top + dot.transform[1].translateY;
        assert.equal(dot.width, plot.endpointRadius * 2);
        assert.equal(dot.height, dot.width);
        assert.equal(dot.borderRadius, plot.endpointRadius);
        assert.ok(Math.abs(x + dot.width / 2 - curveX) < tolerance);
        assert.ok(Math.abs(y + dot.height / 2 - curveY) < tolerance);
        const gap = Math.min(x, width - x - dot.width, y, height - y - dot.height);
        assert.ok(gap > 0 && gap + tolerance >= plot.endpointGap, `endpoint gap: ${gap}`);
      }
    }
  }
});

test("zoom aligns the elapsed day on both curves even on day one and in unequal months", () => {
  const load = modules({ "src/lib/currencyPreference.ts": currencyMock });
  const { buildExpenseComparisonChart } = load("src/utils/expenseComparisonChart.ts");
  const { ExpenseMountainLayout: layout } = load("src/constants/monthlyInsightCharts.ts");
  const days = (month, length) =>
    Array.from({ length }, (_, i) => ({
      date: `2026-${month}-${String(i + 1).padStart(2, "0")}`,
      amount: (i + 1) * 10,
    }));
  for (const [current, previous] of [
    [31, 28],
    [28, 31],
    [30, 30],
  ]) {
    const series = { current: days("03", current), previous: days("02", previous) };
    for (let day = 1; day < Math.min(current, previous); day++) {
      const chart = buildExpenseComparisonChart(series, series.current[day - 1].date);
      const project = (x) => x * chart.scaleX + chart.translateX;
      const right = layout.width - layout.inset;
      assert.ok(Math.abs(project(chart.endpoint.x) - right) < 1e-8);
      assert.ok(
        Math.abs(project(day === 1 ? chart.revealStart : layout.inset) - layout.inset) < 1e-8,
      );
      assert.ok(!/NaN|Infinity/.test(chart.current.line + chart.previous.area));
      if (day === 1) {
        assert.ok(chart.current.line.startsWith(`M ${chart.revealStart} ${chart.endpoint.y} `));
        assert.ok(chart.previous.line.startsWith(`M ${chart.revealStart} ${chart.endpoint.y} `));
      }
    }
  }
});
