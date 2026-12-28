const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const { appThemeMock } = require("./themeTestMocks.cjs");
const jsx = (type, props) => (typeof type === "function" ? type(props) : { type, props });
const styleOf = ({ props: { style } }, pressed = false) =>
  Object.assign({}, ...(typeof style === "function" ? style({ pressed }) : style).flat());

function footerModules(viewport, glassAvailable, theme = "light") {
  return modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Pressable: "Button",
      Text: "Text",
      useWindowDimensions: () => viewport,
      StyleSheet: { create: (styles) => styles },
    },
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0 }),
    },
    "expo-glass-effect": {
      GlassView: "Glass",
      isLiquidGlassAvailable: () => true,
      isGlassEffectAPIAvailable: () => glassAvailable,
    },
    "src/lib/appTheme.ts": { ...appThemeMock, getAppColorScheme: () => theme },
    "src/hooks/useAppTheme.ts": { useAppTheme: () => theme },
    "./AppIcons": { Feather: "Feather", MaterialCommunityIcons: "Icon" },
  });
}

test("monthly actions share one left capsule and leave a distinct manual add on the right", () => {
  const viewport = {};
  const load = footerModules(viewport, false);
  const { EntryAppendUi } = load("src/constants/entryAppend.ts");
  const { AppBottomNavigation } = load("src/components/AppBottomNavigation.tsx");
  const { tutorialTargets } = load("src/lib/tutorialTargets.ts");
  const pressed = [];
  for (const [size, scale, compact] of [
    [390, 1, false],
    [320, 1, true],
    [390, 1.3, true],
    [280, 1, true],
  ]) {
    viewport.width = size;
    viewport.fontScale = scale;
    for (const [disabled, readOnly] of [
      [false, false],
      [false, true],
      [true, false],
    ]) {
      pressed.length = 0;
      const root = AppBottomNavigation({
        activeScreen: "calendar",
        disabled,
        isTodaySelected: false,
        entryAppend: {
          selectedDate: "2026-12-21",
          disabled: readOnly,
          onAdd: () => pressed.push("add"),
        },
        onSelect: (screen) => pressed.push(screen),
      });
      const [nav, action] = root.props.children.props.children;
      const group = nav.props.children;
      const [today, divider, buttons] = group.props.children;
      assert.equal(nav.props.ref, tutorialTargets.tabs.ref);
      assert.equal(group.type, "View");
      assert.ok(styleOf(group).backgroundColor);
      assert.equal(today.props.children.props.children, "오늘");
      assert.equal(today.props.accessibilityLabel, "오늘");
      assert.equal(divider.props.style.width, 1);
      assert.equal(
        styleOf(action).paddingEnd,
        compact ? EntryAppendUi.compactPadding : EntryAppendUi.paddingEnd,
      );
      assert.equal(action.props.ref, tutorialTargets.append.ref);
      assert.equal(action.props.disabled, disabled || readOnly);
      assert.match(action.props.accessibilityLabel, /내역 추가.*21일/);
      for (const button of [today, ...buttons, action]) {
        assert.equal(styleOf(button).height, 44);
        if (!button.props.disabled) assert.ok(styleOf(button, true).opacity < 1);
        button.props.onPress();
      }
      const expected = ["calendar", "charts", "assets"];
      if (!readOnly) expected.push("add");
      assert.deepEqual(pressed, disabled ? [] : expected);
    }
  }
});

test("each footer capsule has one interactive glass surface with independent button actions", () => {
  for (const theme of ["light", "dark"]) {
    const load = footerModules({ width: 390, fontScale: 1 }, true, theme);
    const { AppBottomNavigation } = load("src/components/AppBottomNavigation.tsx");
    const { tutorialTargets } = load("src/lib/tutorialTargets.ts");
    const colors = load("src/constants/colors.ts").getAppColors();
    const taps = [];
    const render = (entryAppend, disabled = false, isTodaySelected = false) =>
      AppBottomNavigation({
        activeScreen: "calendar",
        disabled,
        isTodaySelected,
        entryAppend,
        onSelect: (screen) => taps.push(screen),
      }).props.children.props.children;
    const checkCapsule = (glass, enabled) => {
      assert.equal(glass.type, "Glass");
      assert.equal(glass.props.glassEffectStyle, "regular");
      assert.equal(glass.props.colorScheme, theme);
      assert.equal(glass.props.isInteractive, enabled);
      assert.notEqual(glass.props.pointerEvents, "none");
      assert.equal(styleOf(glass).borderRadius, 22);
      assert.equal(styleOf(glass).flexDirection, "row");
    };
    const press = (button, enabled) => {
      assert.equal(button.type, "Button");
      assert.equal(button.props.disabled, !enabled);
      assert.equal(styleOf(button).height, 44);
      assert.equal(styleOf(button).backgroundColor, undefined);
      assert.ok(
        Array.isArray(button.props.style),
        "native glass handles presses without JS opacity",
      );
      assert.equal(styleOf(button).minWidth, 44);
      button.props.onPress();
    };
    for (const [busy, todaySelected, readOnly] of [
      [false, false, false],
      [false, true, false],
      [false, false, true],
      [true, false, false],
    ]) {
      taps.length = 0;
      const [nav, add] = render(
        {
          selectedDate: "2026-12-21",
          disabled: readOnly,
          onAdd: () => taps.push("add"),
        },
        busy,
        todaySelected,
      );
      const group = nav.props.children;
      const [today, divider, shortcuts] = group.props.children;
      assert.equal(nav.type, "View");
      assert.equal(nav.props.ref, tutorialTargets.tabs.ref);
      checkCapsule(group, !busy);
      checkCapsule(add, !busy && !readOnly);
      assert.equal(group.props.tintColor, undefined);
      assert.equal(divider.props.style.width, 1);
      assert.equal(styleOf(add).flexShrink, 1);
      assert.equal(add.props.tintColor, colors.primary);
      assert.equal(add.props.children.props.ref, tutorialTargets.append.ref);
      assert.equal(add.props.children.props.children[0].props.color, colors.onPrimary);
      press(today, !busy && !todaySelected);
      for (const shortcut of shortcuts) press(shortcut, !busy);
      press(add.props.children, !busy && !readOnly);
      const expected = ["charts", "assets"];
      if (!todaySelected) expected.unshift("calendar");
      if (!readOnly) expected.push("add");
      assert.deepEqual(taps, busy ? [] : expected);
    }
    taps.length = 0;
    const [today, shortcuts] = render();
    checkCapsule(today, true);
    checkCapsule(shortcuts, true);
    press(today.props.children, true);
    for (const shortcut of shortcuts.props.children[2]) press(shortcut, true);
    assert.deepEqual(taps, ["calendar", "charts", "assets"]);
  }
});

test("the year footer keeps its translucent tint behind both groups in light and dark", () => {
  for (const theme of ["light", "dark"]) {
    const load = footerModules({ width: 390, fontScale: 1 }, false, theme);
    const { AppBottomNavigation } = load("src/components/AppBottomNavigation.tsx");
    const colors = load("src/constants/colors.ts").getAppColors();
    const root = AppBottomNavigation({ activeScreen: "calendar" });
    assert.equal(root.props.pointerEvents, "box-none");
    assert.match(colors.floatingControlSurface, /rgba\(.+, 0\.\d+\)/);
    for (const group of root.props.children.props.children) {
      const style = styleOf(group);
      assert.equal(style.backgroundColor, colors.floatingControlSurface);
      assert.equal(style.opacity, undefined);
    }
  }
});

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
      useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
      StyleSheet: { create: (styles) => styles },
    },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ bottom, left: 0, right: 0 }) },
    "./LedgerEntryAddButton": { LedgerEntryAddButton: "Add" },
    "../contexts/BottomContentInsetContext": { BottomContentInsetContext: "Inset" },
    "expo-glass-effect": { isLiquidGlassAvailable: () => false },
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
    const [today] = controls.props.children.props.children;
    assert.equal(position.position, "absolute");
    assert.equal(position.paddingHorizontal, 24);
    assert.equal(styleOf(today).paddingHorizontal, 16);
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
