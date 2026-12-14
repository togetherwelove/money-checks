const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });

test("floating actions respect the home indicator and reserve scroll space only where shown", () => {
  let bottom = 0,
    measured = null;
  const load = modules({
    react: { useContext: () => measured },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Button",
      Text: "Text",
      StyleSheet: { create: (styles) => styles },
    },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ bottom }) },
    "../contexts/BottomContentInsetContext": { BottomContentInsetContext: "Inset" },
    "./HeaderGlass": { HeaderGlass: "Glass" },
    "./AppFooterTabBar": { AppFooterTabBar: "Actions" },
  });
  const { AppBottomNavigation } = load("src/components/AppBottomNavigation.tsx");
  const { AppFooterContentInset } = load("src/components/AppFooterContentInset.tsx");
  const { FooterTabBarUi: ui } = load("src/constants/menu.ts");
  const contentHeight = () => AppFooterContentInset().props.style[1].height;
  for (bottom of [34, 21, 0]) {
    measured = null;
    const controls = AppBottomNavigation({ activeScreen: "calendar" });
    const [position, inset] = controls.props.style;
    assert.equal(position.position, "absolute");
    assert.equal(position.bottom, 0);
    assert.equal(position.backgroundColor, undefined);
    assert.equal(inset.paddingBottom, Math.max(bottom, ui.bottomGap));
    assert.equal(contentHeight(), inset.paddingBottom + ui.buttonSize + ui.contentBottomGap);
    const nested = AppBottomNavigation({ activeScreen: null });
    assert.equal(nested.props.children, null);
    assert.equal(nested.props.style[1].paddingBottom, bottom);
    measured = bottom + ui.contentBottomGap;
    assert.equal(contentHeight(), measured);
  }
});
