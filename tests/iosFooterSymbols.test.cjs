const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });

test("charts and assets use the existing iOS symbols with no home icon or visible labels", () => {
  const load = modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Button",
      StyleSheet: { create: (styles) => styles, flatten: (style) => style },
    },
    "expo-symbols": { SymbolView: "Symbol" },
  });
  const { MaterialCommunityIcons, Feather } = load("src/components/AppIcons.ios.tsx");
  const decorative = MaterialCommunityIcons({ name: "wallet-outline", accessible: false });
  assert.equal(decorative.props.accessible, false);
  const labeled = Feather({ name: "home", accessibilityLabel: "홈" });
  assert.equal(labeled.props.accessibilityLabel, "홈");
  assert.equal(labeled.props.accessible, undefined);
  assert.equal(MaterialCommunityIcons({ name: "plus-circle" }).props.name, "plus.circle.fill");
  assert.equal(Feather({ name: "plus-circle" }).props.name, "plus.circle");
  const { buildFooterTabs } = load("src/lib/footerTabs.ts");
  const { FooterTabBarUi } = load("src/constants/menu.ts");
  const { getAppColors } = load("src/constants/colors.ts");
  const { AppFooterTabBar } = modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Button",
      StyleSheet: { create: (styles) => styles },
    },
    "expo-glass-effect": {
      GlassView: "Glass",
      isLiquidGlassAvailable: () => true,
      isGlassEffectAPIAvailable: () => true,
    },
    "./AppIcons": { MaterialCommunityIcons },
  })("src/components/AppFooterTabBar.tsx");
  const tabs = buildFooterTabs();
  for (const [activeScreen, expected] of [
    ["calendar", ["chart.pie", "building.columns"]],
    ["charts", ["chart.pie.fill", "building.columns"]],
    ["assets", ["chart.pie", "building.columns.fill"]],
  ]) {
    const group = AppFooterTabBar({ tabs, activeScreen, disabled: false });
    const container = group.type(group.props);
    assert.equal(container.type, "Glass");
    assert.equal(container.props.isInteractive, true);
    const symbols = Array.from(container.props.children[2], (element) => {
      const button = element.type(element.props);
      assert.equal(button.type, "Button");
      const icon = button.props.children;
      const symbol = icon.type(icon.props);
      assert.equal(symbol.type, "Symbol");
      assert.equal(symbol.props.size, FooterTabBarUi.iconSize);
      const color = button.props.accessibilityState.selected
        ? getAppColors().primary
        : getAppColors().text;
      assert.equal(symbol.props.tintColor, color);
      return symbol.props.name;
    });
    assert.deepEqual(symbols, expected);
  }
});
