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

test("switching the comparison changes the copy, color, chart and legend together, then restores the full period", () => {
  const state = hooks();
  const calendar = modules({ "src/lib/currencyPreference.ts": currencyMock })(
    "src/utils/calendar.ts",
  );
  let today = "2026-12-02";
  const load = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Switch: "Switch",
      StyleSheet: { create: (value) => value },
    },
    "@react-navigation/native": { useIsFocused: () => true },
    "src/utils/calendar.ts": { ...calendar, toIsoDate: () => today },
    "src/components/monthlyInsights/ExpenseComparisonGraphic.tsx": {
      ExpenseComparisonGraphic: "Graphic",
    },
  });
  const { MonthlyCashflowSummary } = load(
    "src/components/monthlyInsights/MonthlyCashflowSummary.tsx",
  );
  const { ExpenseComparisonMountain } = load(
    "src/components/monthlyInsights/ExpenseComparisonMountain.tsx",
  );
  const { getAppColors } = load("src/constants/colors.ts");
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
  const render = (previousPeriod = "지난달") =>
    state.render(() => {
      const card = MonthlyCashflowSummary({
        expense: { currentAmount: 800, previousAmount: 200 },
        previousPeriod,
        dailyExpenseComparison: comparison,
      }).props.children;
      const [copy, graph, option] = card.props.children;
      const [sentence, legend] = copy.props.children;
      assert.equal(legend.props.comparison, graph.props.comparison);
      assert.equal(legend.props.currentColor, graph.props.currentColor);
      return {
        sentence: text(sentence),
        toggle: option?.props.children[1].props,
        color: graph.props.currentColor,
        chart: ExpenseComparisonMountain(graph.props).props.children.props.chart,
      };
    });
  const initial = render();
  assert.equal(initial.sentence, "오늘까지 100원\n지난달 총지출보다\n100원 덜 썼어요.");
  assert.equal(initial.color, getAppColors().income);
  assert.equal(initial.toggle.value, false);
  assert.equal(initial.toggle.accessibilityLabel, "11월 1일~11월 2일과 비교");
  initial.toggle.onValueChange(true);
  const matched = render();
  assert.equal(matched.sentence, "오늘까지 100원\n지난달 같은 기간보다\n60원 더 썼어요.");
  assert.equal(matched.color, getAppColors().expense);
  assert.equal(matched.chart.currentAmount, 100);
  assert.equal(matched.chart.previousAmount, 40);
  assert.equal(matched.chart.dayCount, 2);
  assert.equal(
    render("이전 기간").sentence,
    "오늘까지 100원\n이전 기간 첫 2일보다\n60원 더 썼어요.",
  );
  today = "2026-12-01";
  assert.equal(render().toggle.accessibilityLabel, "11월 1일과 비교");
  assert.equal(render().sentence, "오늘까지 25원\n지난달 같은 기간 지출 기록이 없어요.");
  today = "2026-12-02";
  matched.toggle.onValueChange(false);
  const restored = render();
  assert.equal(restored.chart.previousAmount, 200);
  assert.equal(restored.sentence, initial.sentence);
  restored.toggle.onValueChange(true);
  today = "2026-12-03";
  assert.equal(render().toggle, undefined);
  assert.equal(render().sentence, "지난달보다\n600원 더 썼어요.");
  state.unmount();
});
