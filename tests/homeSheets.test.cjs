const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });

test("the sheet switches chart months across year boundaries without changing calendar state", () => {
  const load = modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View", StyleSheet: { create: (styles) => styles } },
    "../AppNativeHeaderTitle": { AppNativeHeaderTitle: "Title" },
    "../IconActionButton": { IconActionButton: "Action" },
  });
  const { ChartMonthTitle } = load("src/components/chartScreen/ChartMonthTitle.tsx");
  const options = {
    currentChartMonth: { title: "2026년 12월", scope: "month" },
    visibleChartMonth: new Date(2026, 11, 1),
    setVisibleChartMonth: (date) => {
      options.visibleChartMonth = date;
    },
  };
  const render = () => ChartMonthTitle(options);
  const [previous, title, next] = render().props.children;
  assert.equal(previous.props.accessibilityLabel, "이전 달");
  assert.equal(next.props.accessibilityLabel, "다음 달");
  assert.equal(title.props.title, options.currentChartMonth.title);
  next.props.onPress();
  assert.equal(options.visibleChartMonth.getFullYear(), 2027);
  assert.equal(options.visibleChartMonth.getMonth(), 0);
  render().props.children[0].props.onPress();
  assert.equal(options.visibleChartMonth.getFullYear(), 2026);
  assert.equal(options.visibleChartMonth.getMonth(), 11);
  options.currentChartMonth = { title: "전체 기간", scope: "all" };
  assert.equal(render().type, "Title");
});

test("asset editing stays in the existing sheet and guards dirty drafts and in-progress saves", () => {
  let guard,
    closes = 0;
  const load = modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { StyleSheet: { create: (styles) => styles } },
    "react-native-safe-area-context": { SafeAreaView: "SafeArea" },
    "@react-navigation/native": {
      usePreventRemove: (active, callback) => {
        guard = active ? callback : null;
      },
    },
    "../entryComposer/EntryComposerHeader": { EntryComposerHeader: "Header" },
  });
  const { AssetEditorFrame } = load("src/components/assets/AssetEditorFrame.tsx");
  const props = {
    title: "자산 추가",
    onClose: () => closes++,
    children: "form",
    dismissible: true,
  };
  const render = (changes) => AssetEditorFrame({ ...props, ...changes });
  const clean = render({});
  assert.equal(clean.type, "SafeArea");
  assert.equal(clean.props.children[1], "form");
  assert.equal(guard, null);
  render({ requiresCloseConfirmation: true });
  guard();
  assert.equal(closes, 1);
  const saving = render({ dismissible: false, action: { loading: true } });
  assert.equal(saving.props.children[0].props.saving, true);
  saving.props.children[0].props.onClose();
  guard();
  assert.equal(closes, 1);
  render({}).props.children[0].props.onClose();
  assert.equal(closes, 2);
});
