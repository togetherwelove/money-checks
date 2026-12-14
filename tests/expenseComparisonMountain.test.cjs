const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, currencyMock, hooks } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });

test("comparison shows only the graphic and gates animation by screen and page visibility", () => {
  const state = hooks();
  let focused = true;
  const load = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@react-navigation/native": { useIsFocused: () => focused },
    "react-native": { View: "View", Text: "Text", StyleSheet: { create: (value) => value } },
    "src/components/monthlyInsights/ExpenseComparisonGraphic.tsx": {
      ExpenseComparisonGraphic: "Graphic",
    },
    "src/lib/currencyPreference.ts": currencyMock,
  });
  const { ExpenseComparisonMountain } = load(
    "src/components/monthlyInsights/ExpenseComparisonMountain.tsx",
  );
  const comparison = {
    current: [
      { date: "2020-11-01", amount: 100 },
      { date: "2020-11-02", amount: 150 },
    ],
    previous: [
      { date: "2020-10-01", amount: 120 },
      { date: "2020-10-02", amount: 200 },
    ],
  };
  const render = (isActive = true) =>
    state.render(() => ExpenseComparisonMountain({ comparison, isActive }));
  const tree = render();
  const graphic = tree.props.children;
  assert.equal(graphic.type, "Graphic");
  assert.equal(graphic.props.chart.currentAmount, 150);
  assert.equal(graphic.props.isActive, true);
  assert.equal(render(false).props.children.props.isActive, false);
  focused = false;
  assert.equal(render().props.children.props.isActive, false);
  state.unmount();
});

test("one card tap switches the caption, graph, legend and zoom hint together", () => {
  const state = hooks();
  const calendar = modules({ "src/lib/currencyPreference.ts": currencyMock })(
    "src/utils/calendar.ts",
  );
  let today = "2026-12-02";
  let focused = true;
  let expanded = false;
  const progress = { interpolate: (config) => config };
  const load = modules({
    react: state.react,
    "src/components/AppIcons.tsx": { Feather: "Icon" },
    "src/hooks/useExpenseComparisonMotion.ts": {
      useExpenseComparisonMotion: (active) => ({
        progress,
        expanded,
        toggleZoom: () => {
          if (active) expanded = !expanded;
        },
      }),
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Animated: { Text: "Text", View: "View" },
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      StyleSheet: { create: (value) => value },
    },
    "@react-navigation/native": { useIsFocused: () => focused },
    "src/utils/calendar.ts": { ...calendar, toIsoDate: () => today },
    "src/components/monthlyInsights/ExpenseComparisonGraphic.tsx": {
      ExpenseComparisonGraphic: "Graphic",
    },
  });
  const { MonthlyCashflowSummary } = load(
    "src/components/monthlyInsights/MonthlyCashflowSummary.tsx",
  );
  const { getAppColors } = load("src/constants/colors.ts");
  const { ExpenseMountainLayout: plot } = load("src/constants/monthlyInsightCharts.ts");
  const text = (node) =>
    Array.isArray(node)
      ? node.map(text).join("")
      : typeof node === "string"
        ? node
        : node?.props
          ? text(node.props.children)
          : "";
  const comparison = {
    current: [
      { date: "2026-12-01", amount: 25 },
      { date: "2026-12-02", amount: 100 },
      { date: "2026-12-03", amount: 800 },
    ],
    previous: [
      { date: "2026-11-01", amount: 0 },
      { date: "2026-11-02", amount: 40 },
      { date: "2026-11-03", amount: 200 },
    ],
  };
  const render = (previousPeriod = "지난달", dailyExpenseComparison = comparison) =>
    state.render(() => {
      const summary = MonthlyCashflowSummary({
        expense: { currentAmount: 800, previousAmount: 200 },
        previousPeriod,
        dailyExpenseComparison,
      });
      const card = summary.type === "View" ? summary : summary.type(summary.props);
      const content = card.props.children;
      const [row, footer] = content.props.children;
      const [copy, graph] = row.props.children;
      const mountain = graph.type(graph.props);
      const sentence = copy.props.children;
      const [legend, hint] = footer.props.children;
      assert.equal(mountain.type, "View");
      assert.equal(mountain.props.onPress, undefined);
      assert.equal(mountain.props.children.type, "Graphic");
      assert.equal(legend.props.comparison, graph.props.comparison);
      assert.equal(legend.props.currentColor, graph.props.currentColor);
      assert.equal(graph.props.isActive, true);
      let visible = text(sentence);
      if (graph.props.zoom) {
        assert.equal(card.type, "Pressable");
        assert.equal(content.props.pointerEvents, "none");
        assert.equal(content.props.accessibilityElementsHidden, true);
        assert.equal(content.props.importantForAccessibility, "no-hide-descendants");
        assert.equal(card.props.accessibilityRole, "button");
        assert.equal(card.props.accessibilityState.expanded, expanded);
        assert.equal(card.props.accessibilityState.disabled, !focused);
        assert.equal(
          card.props.style({ pressed: true })[1].backgroundColor,
          getAppColors().surfaceStrong,
        );
        assert.equal(mountain.props.children.props.zoom, progress);
        assert.equal(sentence.props.progress, progress);
        const caption = expanded ? sentence.props.matched : sentence.props.full;
        visible = caption.prefix + caption.amount + caption.suffix;
        const period = expanded ? "당일까지 비교" : "전체 기간 비교";
        assert.equal(
          card.props.accessibilityValue.text,
          `${period}, ${visible.replace("\n", " ")}`,
        );
        assert.match(card.props.accessibilityHint, expanded ? /축소/ : /확대/);
        const action = hint.type(hint.props);
        assert.equal(action.props.onPress, undefined);
        assert.equal(text(action), expanded ? "축소" : "확대");
        assert.equal(action.props.children[0].props.name, expanded ? "zoom-out" : "zoom-in");
      } else {
        assert.equal(card.type, "View");
        assert.equal(card.props.onPress, undefined);
        assert.equal(hint, null);
        assert.equal(mountain.props.children.props.zoom, undefined);
      }
      return {
        sentence: visible,
        chartStyle: mountain.props.style,
        tap: card.props.onPress,
        disabled: card.props.disabled,
        color: graph.props.currentColor,
        chart: mountain.props.children.props.chart,
      };
    });
  const initial = render();
  assert.equal(initial.chartStyle.aspectRatio, 1 / plot.heightToWidthRatio);
  assert.equal(initial.chartStyle.minHeight, plot.minimumHeight);
  assert.equal(initial.chartStyle.maxHeight, plot.height);
  assert.equal(initial.sentence, "지난달보다\n100원 덜 썼어요.");
  assert.equal(render("이전 기간").sentence, "이전 기간보다\n100원 덜 썼어요.");
  assert.deepEqual(Array.from(initial.color.outputRange), [
    getAppColors().income,
    getAppColors().expense,
  ]);
  assert.equal(initial.disabled, false);
  focused = false;
  const inactive = render();
  assert.equal(inactive.disabled, true);
  inactive.tap();
  assert.equal(expanded, false);
  focused = true;
  initial.tap();
  const matched = render();
  assert.equal(matched.chartStyle, initial.chartStyle);
  assert.equal(matched.sentence, "같은 기간보다\n60원 더 썼어요.");
  assert.equal(matched.chart.currentAmount, 100);
  assert.equal(matched.chart.previousAmount, 200);
  assert.equal(matched.chart.dayCount, 3);
  assert.equal(matched.chart.scaleX, 2);
  assert.equal(matched.chart.animationKey, initial.chart.animationKey);
  assert.equal(render("이전 기간").sentence, matched.sentence);
  const equal = render("지난달", {
    ...comparison,
    previous: comparison.previous.map((day, index) => ({
      ...day,
      amount: comparison.current[index].amount,
    })),
  });
  assert.equal(equal.sentence, "지출이 같아요.");
  today = "2026-12-01";
  const firstDay = render();
  assert.equal(typeof firstDay.tap, "function");
  assert.equal(firstDay.sentence, "같은 기간 지출이 없어요.");
  today = "2026-12-02";
  firstDay.tap();
  const restored = render();
  assert.equal(restored.chartStyle, initial.chartStyle);
  assert.equal(restored.chart.previousAmount, 200);
  assert.equal(restored.sentence, initial.sentence);
  restored.tap();
  today = "2026-12-03";
  assert.equal(render().tap, undefined);
  assert.equal(render().sentence, "지난달보다\n600원 더 썼어요.");
  today = "2026-11-30";
  assert.equal(render().tap, undefined);
  today = "2026-12-02";
  assert.equal(render("지난달", { ...comparison, previous: [] }).tap, undefined);
  state.unmount();
});
