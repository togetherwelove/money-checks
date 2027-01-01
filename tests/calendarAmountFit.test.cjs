const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const jsx = (type, props) => ({ type, props });
function fixture(scale = 1) {
  const state = hooks();
  const load = modules({
    react: { ...state.react, memo: (component) => component },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": { Text: "Text", StyleSheet: { create: (styles) => styles } },
  });
  const { CalendarAmountLine, calendarAmountSizes } = load(
    "src/components/monthCalendarPager/CalendarAmountLine.tsx",
  );
  const sizes = calendarAmountSizes(scale);
  function render(amount, label, fontWeight = "600") {
    return state.render(() => {
      const result = CalendarAmountLine({ amount, label, sizes, textStyle: { fontWeight } });
      const [visible, measure] = result.props.children;
      return { visible, measure, style: Object.assign({}, ...visible.props.style) };
    });
  }
  return { load, render, sizes, state };
}

test("calendar preserves the signed won amount first and never promotes a lower unit by rounding", () => {
  const { load } = fixture();
  const { calendarAmountLabels, formatChartAxisCurrency } = load("src/utils/currency.ts");
  for (const [amount, full, ...alternatives] of [
    [9999, "-9,999"],
    [10000, "+10,000", "+1만"],
    [1179870, "-1,179,870", "-117만"],
    [12345678, "+12,345,678", "+1,234만"],
    [99999999, "-99,999,999", "-9,999만"],
    [100000000, "+100,000,000", "+1억"],
    [123456789, "-123,456,789", "-1.23억", "-1억"],
    [999999999, "+999,999,999", "+9.99억", "+9억"],
    [123456789012, "+123,456,789,012", "+1,234.56억", "+1,234억"],
  ]) {
    assert.deepEqual(Array.from(calendarAmountLabels(amount, full)), [full, ...alternatives]);
  }
  assert.equal(formatChartAxisCurrency(9999), "10천");
  assert.equal(formatChartAxisCurrency(1179870), "117.99만");
});

function measureLabels({ measure }, widths) {
  const lines = [];
  for (const { props } of measure.props.children) {
    const labels = props.children.join("").trim().split("\n");
    for (const label of labels) {
      lines.push({ text: label, width: widths[label](props.style.fontSize) });
    }
  }
  measure.props.onTextLayout({ nativeEvent: { lines } });
}

function resize({ visible }, width) {
  visible.props.onLayout({ nativeEvent: { layout: { width } } });
}

test("full won wins at size 8, even a fractional overflow shrinks, and widening restores the amount", () => {
  const { render, state } = fixture();
  const expense = () => render(12345678, "-12,345,678", "700");
  const initial = expense();
  assert.equal(initial.visible.props.children, "-12,345,678");
  assert.equal(initial.style.fontSize, 11);
  assert.equal(initial.measure.props.accessible, false);
  assert.equal(initial.measure.props.pointerEvents, "none");
  assert.equal(Object.assign({}, ...initial.measure.props.style).fontWeight, "700");
  measureLabels(initial, {
    "-12,345,678": (size) => size * 5,
    "-1,234만": (size) => size * 3.8,
  });
  for (const [width, expected, size] of [
    [40, "-12,345,678", 8],
    [39.99, "-1,234만", 10],
    [44.99, "-12,345,678", 8],
    [55, "-12,345,678", 11],
  ]) {
    resize(expense(), width);
    const { visible, measure, style } = expense();
    assert.equal(visible.props.children, expected);
    assert.equal(visible.props.numberOfLines, 1);
    assert.equal(visible.props.allowFontScaling, false);
    assert.equal(style.fontSize, size);
    assert.equal(style.lineHeight, initial.style.lineHeight);
    assert.ok(!measure);
  }
  assert.ok(render(12345678, "-12,345,678", "600").measure);
  assert.ok(render(1500, "-1,500", "700").measure);
  state.unmount();
});

test("larger text respects the compact cap and falls back to whole 억 only when necessary", () => {
  const { state, sizes, render } = fixture(2);
  assert.equal(sizes[0].fontSize, 8);
  assert.equal(sizes.at(-1).fontSize, 11 * 1.3);
  assert.equal(fixture(0.7).sizes[0].fontSize, 8);
  const income = () => render(123456789012, "+123,456,789,012");
  resize(income(), 48);
  measureLabels(income(), {
    "+123,456,789,012": (size) => size * 9,
    "+1,234.56억": (size) => size * 6,
    "+1,234억": (size) => size * 4,
  });
  assert.equal(income().visible.props.children, "+1,234.56억");
  assert.equal(income().style.fontSize, 8);
  resize(income(), 44);
  assert.equal(income().visible.props.children, "+1,234억");
  assert.equal(income().style.fontSize, 11);
  assert.equal(income().style.lineHeight, 13 * 1.3);
  state.unmount();
});
