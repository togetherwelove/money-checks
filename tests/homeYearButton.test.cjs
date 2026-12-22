const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const jsx = (type, props) => ({ type, props });
const nativeModifiers = Object.fromEntries(
  [
    "accessibilityLabel",
    "background",
    "buttonStyle",
    "contentShape",
    "defaultMinSize",
    "dynamicTypeSize",
    "foregroundStyle",
    "frame",
    "glassEffect",
    "height",
    "labelStyle",
    "lineLimit",
    "minimumScaleFactor",
    "monospacedDigit",
    "padding",
    "semantics",
    "wrapContentHeight",
  ].map((name) => [name, (value) => ({ name, value })]),
);

for (const [platform, appearance] of [
  ["ios", "glass"],
  ["ios", "solid"],
  ["android", "FilledTonalButton"],
]) {
  test(`${platform} year button keeps its ${appearance} style with a neutral label and chevron`, () => {
    let fontScale = 1;
    const load = modules({
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": { useWindowDimensions: () => ({ fontScale }) },
      "expo-glass-effect": { isLiquidGlassAvailable: () => appearance === "glass" },
      "@expo/ui/swift-ui": { Host: "SwiftUI", Button: "Button", Label: "Label" },
      "@expo/ui/swift-ui/modifiers": {
        ...nativeModifiers,
        shapes: {
          rectangle: () => ({ shape: "rectangle" }),
          capsule: () => ({ shape: "capsule" }),
        },
      },
      "@expo/ui/jetpack-compose": {
        Host: "Compose",
        FilledTonalButton: "FilledTonalButton",
        Icon: "Icon",
        Text: "Text",
      },
      "@expo/ui/jetpack-compose/modifiers": nativeModifiers,
      "../../../assets/native-icons/chevron-left.xml": "chevron-left",
    });
    const { HomeYearButton } = load(
      `src/components/homeScreen/HomeYearButton${platform === "ios" ? ".ios" : ""}.tsx`,
    );
    const { text: textColor, surfaceStrong } = load("src/constants/colors.ts").getAppColors();
    const { buttonSize } = load("src/constants/headerActions.ts").HeaderActionUi;
    let presses = 0;
    for (const year of ["2026년", "2027년"]) {
      const host = HomeYearButton({ year, onPress: () => presses++ });
      const button = host.props.children;
      const modifier = (name) => button.props.modifiers.find((item) => item.name === name)?.value;
      if (platform === "ios") {
        assert.equal(host.type, "SwiftUI");
        assert.equal(host.props.matchContents, undefined);
        assert.equal(host.props.alignment, "center");
        assert.ok(host.props.style.width > buttonSize);
        assert.equal(host.props.style.height, buttonSize);
        assert.equal(button.type, "Button");
        const label = button.props.children;
        const labelModifier = (name) =>
          label.props.modifiers.find((item) => item.name === name)?.value;
        assert.equal(label.props.systemImage, "chevron.left");
        assert.equal(label.props.title, year);
        assert.deepEqual(labelModifier("frame"), host.props.style);
        assert.equal(labelModifier("contentShape").shape, "rectangle");
        assert.equal(labelModifier("labelStyle"), "titleAndIcon");
        assert.equal(modifier("buttonStyle"), "plain");
        assert.equal(modifier("foregroundStyle"), textColor);
        if (appearance === "glass") {
          assert.equal(modifier("glassEffect").shape, "capsule");
          assert.equal(modifier("glassEffect").glass.interactive, true);
        } else {
          assert.equal(modifier("background"), surfaceStrong);
        }
        assert.equal(modifier("accessibilityLabel"), `${year} 연간 달력 보기`);
        button.props.onPress();
      } else {
        assert.ok(host.props.matchContents);
        assert.equal(host.props.style.alignSelf, "flex-start");
        assert.equal(host.props.style.minHeight, buttonSize);
        assert.equal(host.type, "Compose");
        assert.equal(button.type, appearance);
        assert.equal(modifier("defaultMinSize").minHeight, 48);
        assert.deepEqual(
          Array.from(button.props.modifiers, (item) => item.name),
          ["defaultMinSize", "wrapContentHeight", "height", "semantics"],
        );
        assert.equal(modifier("height"), buttonSize);
        assert.equal(button.props.colors.contentColor, textColor);
        assert.equal(button.props.colors.containerColor, surfaceStrong);
        assert.deepEqual(
          Array.from(button.props.children, (child) => child.type),
          ["Icon", "Text"],
        );
        const [icon, text] = button.props.children;
        assert.equal(icon.props.source, "chevron-left");
        assert.equal(text.props.children, year);
        assert.equal(modifier("semantics").contentDescription, `${year} 연간 달력 보기`);
        button.props.onClick();
      }
    }
    assert.equal(presses, 2);
    if (platform === "ios") {
      const measure = (scale) => {
        fontScale = scale;
        const host = HomeYearButton({ year: "2027년", onPress() {} });
        const label = host.props.children.props.children;
        const frame = label.props.modifiers.find((item) => item.name === "frame").value;
        assert.deepEqual(frame, host.props.style);
        assert.equal(frame.height, buttonSize);
        return frame.width;
      };
      assert.ok(measure(1.3) > measure(1));
      assert.equal(measure(2), measure(1.3));
    } else {
      fontScale = 1.5;
      const button = HomeYearButton({ year: "2027년", onPress() {} }).props.children;
      const height = button.props.modifiers.find((item) => item.name === "height").value;
      const { top, bottom } = button.props.contentPadding;
      const { AppLineHeight } = load("src/constants/typography.ts");
      assert.ok(height - top - bottom >= AppLineHeight.label * fontScale);
    }
  });
}

test("guest home uses the shared year and month heading without a second stack title", () => {
  const state = hooks();
  const load = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View", StyleSheet: { create: (value) => value, hairlineWidth: 1 } },
    "@react-navigation/native": { NavigationContainer: "Navigation", useIsFocused: () => true },
    "@react-navigation/native-stack": {
      createNativeStackNavigator: () => ({ Navigator: "Stack", Screen: "Screen" }),
    },
    "../lib/navigationTheme": { getAppNavigationTheme: () => ({}) },
    "../components/PrimaryHeaderActions": { PrimaryHeaderActions: "Actions" },
    "react-native-safe-area-context": { SafeAreaProvider: "Provider", SafeAreaView: "Safe" },
    "../components/ActionButton": { ActionButton: "Action" },
    "../components/AppNativeHeaderTitle": { AppNativeHeaderTitle: "Title" },
    "../components/tutorial/ScreenTutorial": { ScreenTutorial: "Tutorial" },
    "../contexts/BottomContentInsetContext": { BottomContentInsetContext: { Provider: "Inset" } },
    "../contexts/ExpenseTextColorContext": { ExpenseTextColorProvider: "Colors" },
    "../hooks/useGuestHomeState": { useGuestHomeState: (selectedDate) => ({ selectedDate }) },
    "../screens/HomeScreen": { HomeScreen: "Home" },
    "../components/IconActionButton": { IconActionButton: "Action" },
  });
  const { GuestApp } = load("src/app/GuestApp.tsx");
  const props = { selectedDate: "2027-01-01", onSelectDate() {}, onLogin() {}, onRegister() {} };
  const app = state.render(() => GuestApp(props));
  const stack = app.props.children.props.children;
  assert.equal(stack.props.initialRouteName, "calendar");
  const [calendar, sheets] = stack.props.children;
  const layout = stack.props.screenLayout;
  assert.equal(layout({ route: { name: "calendar" }, children: calendar, options: {} }), calendar);
  const sheet = layout({
    route: { name: "charts" },
    children: sheets[0],
    options: { presentation: "formSheet" },
  });
  assert.equal(sheet.type, "Provider");
  assert.deepEqual(Array.from(sheet.props.children.props.edges), ["left", "right"]);
  assert.equal(sheet.props.children.props.children.props.children, sheets[0]);
  assert.equal(calendar.props.options.headerTitle, "");
  const opened = [];
  const navigation = { setOptions() {}, navigate: (name) => opened.push(name), goBack() {} };
  const [home, guide] = calendar.props.children({ navigation }).props.children;
  assert.equal(home.type, "Home");
  assert.equal(guide.props.screen, "calendar");
  assert.equal(home.props.state.selectedDate, props.selectedDate);
  assert.equal(home.props.onSelectCalendarDate, props.onSelectDate);
  assert.equal(home.props.entryAppend.selectedDate, props.selectedDate);
  assert.equal(home.props.entryAppend.onAdd, props.onRegister);
  assert.match(home.props.entryAppend.hintLabel, /로그인/);
  assert.equal(home.props.entryAppend.disabled, false);
  assert.equal(home.props.setHeaderOptions, navigation.setOptions);
  assert.equal(calendar.props.options.headerRight().props.onSearch, props.onLogin);
  assert.equal(calendar.props.options.headerRight().props.onMenu, props.onLogin);
  for (const sheet of sheets) {
    home.props.onOpenSheet(sheet.props.name);
    const options = sheet.props.options({ navigation });
    assert.equal(options.presentation, "formSheet");
    assert.equal(options.headerTitle().type, "Title");
    assert.equal(sheet.props.children().props.children[1].props.onPress, props.onLogin);
  }
  assert.deepEqual(opened, ["charts", "assets"]);
  state.unmount();
});
