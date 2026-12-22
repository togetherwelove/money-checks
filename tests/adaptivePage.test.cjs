const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const jsx = (type, props) => ({ type, props });

test("only content-sized sheets expose their scroll view directly to the native stack", () => {
  const load = modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View", StyleSheet: { create: (styles) => styles } },
    "react-native-safe-area-context": { SafeAreaProvider: "Window", SafeAreaView: "Insets" },
    "src/hooks/useResponsiveFrame.ts": {},
  });
  const { layoutAppScreen } = load("src/components/AdaptivePage.tsx");
  const children = jsx("Scroll", {});
  const layout = (name, sheetAllowedDetents) =>
    layoutAppScreen({
      route: { name },
      options: { presentation: "formSheet", sheetAllowedDetents },
      children,
    });
  assert.equal(layout("calendar-heatmap", "fitToContents"), children);
  assert.equal(layout("assets", [0.75, 1]).type, "Window");
  assert.equal(layout("contact-support").type, "Window");
});

test("the iOS window observes one fold and single pages follow its position without replacing their contents", () => {
  const ui = hooks();
  let fold = null;
  let insets = { left: 40, top: 0, right: 0, bottom: 20 };
  let rect = { x: 40, y: 60, width: 720, height: 600 };
  const load = modules(
    {
      react: {
        ...ui.react,
        useLayoutEffect: ui.react.useEffect,
        createContext: () => ({ Provider: "Division" }),
        useContext: () => fold,
      },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": { View: "View", StyleSheet: { create: (styles) => styles } },
      "react-native-safe-area-context": {
        SafeAreaProvider: "Window",
        useSafeAreaInsets: () => insets,
      },
      "@jusev/react-native-fold": { useFoldSignals: () => ({ fold }) },
    },
    {},
    "ios",
  );
  const { AppWindowProvider } = load("src/contexts/AppWindow.ios.tsx");
  const { AdaptivePage, layoutAppScreen } = load("src/components/AdaptivePage.tsx");
  const { ResponsiveLayout } = load("src/constants/responsiveLayout.ts");
  const { AppLayout } = load("src/constants/layout.ts");
  const draft = jsx("Draft", { value: "123" });
  const render = (size) => ui.render(() => AdaptivePage({ size, children: draft }));
  const first = render();
  first.props.ref.current = { getBoundingClientRect: () => rect };
  const padding = () => {
    const page = render();
    assert.equal(page.props.children.props.children, draft);
    return Object.assign({}, ...page.props.style);
  };
  assert.equal(first.props.children.props.style.maxWidth, AppLayout.pageContentMaxWidth);
  assert.equal(render("form").props.children.props.style.maxWidth, ResponsiveLayout.formMaxWidth);
  assert.equal(render("viewport").props.children.props.style.maxWidth, undefined);
  assert.equal(
    layoutAppScreen({ route: { name: "all-menu" }, options: {}, children: draft }).type,
    AdaptivePage,
  );
  fold = { x: 390, y: 0, width: 20, height: 700 };
  const provider = AppWindowProvider({ children: draft });
  assert.equal(provider.type, "Window");
  assert.equal(provider.props.children.props.value, fold);
  assert.equal(padding().paddingRight, 370);
  insets = { ...insets, left: 56 };
  rect = { ...rect, x: 56 };
  assert.equal(padding().paddingLeft, 354);
  fold = { x: 0, y: 320, width: 800, height: 20 };
  assert.equal(padding().paddingBottom, 340);
  rect = { ...rect, y: 280, height: 360 };
  render().props.onLayout({ nativeEvent: { layout: rect } });
  assert.equal(padding().paddingTop, 60);
  fold = null;
  assert.equal(padding().paddingBottom, undefined);
  assert.equal(padding().paddingTop, undefined);
  ui.unmount();
});

test("the ordinary window provider needs no native fold module", () => {
  const load = modules({ "react-native-safe-area-context": { SafeAreaProvider: "Window" } });
  const { AppWindowProvider, useWindowDivision } = load("src/contexts/AppWindow.tsx");
  assert.equal(AppWindowProvider, "Window");
  assert.equal(useWindowDivision(), null);
});
