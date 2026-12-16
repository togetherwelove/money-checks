const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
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

test("the asset editor replaces only header actions and protects the latest draft", () => {
  const state = hooks();
  const options = { headerShown: true, headerRight: () => "close sheet" };
  const calls = [];
  let guard;
  let updates = 0;
  const navigation = {
    setOptions(value) {
      updates++;
      Object.assign(options, value);
    },
  };
  const load = modules({
    react: { ...state.react, useLayoutEffect: state.react.useEffect },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { ActivityIndicator: "Busy", StyleSheet: { create: (styles) => styles } },
    "react-native-safe-area-context": { SafeAreaView: "SafeArea" },
    "@react-navigation/native": {
      useNavigation: () => navigation,
      usePreventRemove: (active, callback) => {
        guard = active ? callback : null;
      },
    },
    "src/components/IconActionButton.tsx": { IconActionButton: "Button" },
    "src/components/AppNativeHeaderTitle.tsx": { AppNativeHeaderTitle: "Title" },
  });
  const { AssetEditorFrame } = load("src/components/assets/AssetEditorFrame.tsx");
  const render = (name, action, dirty = false) =>
    state.render(() =>
      AssetEditorFrame({
        title: "자산 수정",
        onClose: () => calls.push("close " + name),
        children: "form",
        dismissible: !action?.loading,
        requiresCloseConfirmation: dirty,
        action: action && { label: "저장", onPress: () => calls.push("save " + name), ...action },
      }),
    );
  const clean = render("initial", {});
  assert.equal(clean.type, "SafeArea");
  assert.equal(clean.props.children, "form");
  assert.equal(guard, null);
  assert.equal(options.headerShown, true);
  assert.equal(options.headerTitle().props.title, "자산 수정");
  assert.equal(options.gestureEnabled, false);
  const close = options.unstable_headerLeftItems()[0].onPress;
  const save = options.unstable_headerRightItems()[0].onPress;
  render("changed", {}, true);
  assert.equal(updates, 1);
  guard();
  save();
  assert.deepEqual(calls, ["close changed", "save changed"]);
  render("invalid", { disabled: true }, true);
  assert.equal(options.headerRight().props.disabled, true);
  save();
  render("saving", { loading: true }, true);
  assert.equal(options.headerRight().type, "Busy");
  assert.equal(options.unstable_headerLeftItems()[0].disabled, true);
  close();
  guard();
  save();
  assert.equal(calls.length, 2);
  render("shared", undefined);
  assert.equal(options.headerRight, undefined);
  assert.equal(options.unstable_headerRightItems, undefined);
  options.headerLeft().props.onPress();
  assert.equal(calls.at(-1), "close shared");
  state.unmount();
  close();
  save();
  assert.equal(calls.length, 3);
});
