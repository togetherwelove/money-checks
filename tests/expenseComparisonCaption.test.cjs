const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, currencyMock, hooks } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });
const flatten = (node) => Object.assign({}, ...node.props.style);
const read = (node) =>
  Array.isArray(node)
    ? node.map(read).join("")
    : typeof node === "string"
      ? node
      : node?.props
        ? read(node.props.children)
        : "";

test("both captions use the same origin, text alignment and baseline even with different amounts", () => {
  const state = hooks();
  const load = modules({
    "src/lib/currencyPreference.ts": currencyMock,
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Animated: { View: "AnimatedView" },
      View: "View",
      Text: "Text",
      StyleSheet: { create: (value) => value },
    },
  });
  const { ExpenseComparisonCaption } = load(
    "src/components/monthlyInsights/ExpenseComparisonCaption.tsx",
  );
  const { getExpenseCaption } = load("src/utils/expenseComparisonCaption.ts");
  const { getAppColors } = load("src/constants/colors.ts");
  const { AppLineHeight } = load("src/constants/typography.ts");
  const { ExpenseComparisonMotion: motion } = load("src/constants/monthlyInsightCharts.ts");
  const full = getExpenseCaption(
    { previousAmount: 3400, deltaAmount: 1800, direction: "decrease" },
    "지난달",
  );
  const matched = getExpenseCaption(
    { previousAmount: 200, deltaAmount: 12345678, direction: "increase" },
    "지난달",
    true,
  );
  const progress = { interpolate: (config) => config };
  const render = (next) =>
    state.render(() =>
      ExpenseComparisonCaption({
        full,
        matched: next,
        progress,
        fullColor: getAppColors().income,
        matchedColor: getAppColors().expense,
      }),
    );
  const node = render(matched);
  assert.equal(node.props.style.flexDirection, "row");
  assert.equal(node.props.style.alignItems, "flex-start");
  const [first, second] = node.props.children;
  assert.equal(read(first), "지난달보다\n1,800원 덜 썼어요.");
  assert.equal(read(second), "같은 기간보다\n12,345,678원 더 썼어요.");
  assert.equal(flatten(second).marginStart, "-100%");
  for (const [layer, color] of [
    [first, getAppColors().income],
    [second, getAppColors().expense],
  ]) {
    assert.equal(flatten(layer).width, "100%");
    assert.equal(flatten(layer).flexShrink, 0);
    const sentence = layer.props.children;
    assert.equal(sentence.props.style.textAlign, "left");
    assert.equal(sentence.props.style.lineHeight, AppLineHeight.label);
    assert.equal(sentence.props.style.includeFontPadding, false);
    assert.equal(flatten(sentence.props.children[1]).color, color);
    assert.deepEqual(Array.from(flatten(layer).opacity.inputRange), [
      motion.full,
      motion.captionMidpoint,
      motion.matched,
    ]);
  }
  // Fade out before fading in, so neither direction can show two amounts at once.
  assert.deepEqual(Array.from(flatten(first).opacity.outputRange), [1, 0, 0]);
  assert.deepEqual(Array.from(flatten(second).opacity.outputRange), [0, 0, 1]);
  const same = getExpenseCaption({ previousAmount: 1600, direction: "same" }, "지난달", true);
  const replacement = render(same).props.children[1];
  assert.equal(read(replacement), "지출이 같아요.");
  assert.equal(flatten(replacement).opacity, flatten(second).opacity);
  state.unmount();
});
