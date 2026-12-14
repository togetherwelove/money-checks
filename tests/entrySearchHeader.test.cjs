const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

function setup(reduceMotion = false) {
  const h = hooks();
  const events = [];
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: h.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native-safe-area-context": { SafeAreaView: "SafeArea" },
    "expo-glass-effect": { GlassView: "Glass", isLiquidGlassAvailable: () => true },
    "src/components/AppIcons.tsx": { Feather: "Icon" },
    "react-native": {
      View: "View",
      Pressable: "Button",
      TextInput: "Input",
      StyleSheet: { create: (styles) => styles, absoluteFill: { top: 0, bottom: 0 } },
      AccessibilityInfo: { isReduceMotionEnabled: async () => reduceMotion },
      Easing: { out: (easing) => easing },
      Keyboard: { dismiss: () => events.push("dismiss") },
      Animated: {
        View: "Animated",
        Value: class {
          setValue(value) {
            events.push(value);
          }
        },
        timing: () => ({
          start: () => events.push("start"),
          stop: () => events.push("stop"),
        }),
      },
    },
  });
  return { load, events, ...h };
}

test("header buttons fill the same height as the search close button", () => {
  const { load, render, unmount } = setup();
  const { PrimaryHeaderActions } = load("src/components/PrimaryHeaderActions.tsx");
  const { EntrySearchHeader } = load("src/components/allEntries/EntrySearchHeader.tsx");
  const [glass, actions] = PrimaryHeaderActions({}).props.children;
  const { style } = glass.type(glass.props).props;
  const [, close] = render(() => EntrySearchHeader({ value: "" })).props.children.props.children;
  const closeHeight = close.props.style({})[0].height;
  assert.equal(closeHeight, 44);
  for (const button of actions) {
    assert.equal(button.props.style({})[0].height - style.top - style.bottom, closeHeight);
  }
  unmount();
});

test("search and menu open independently with the corresponding unread indicators", () => {
  const { load, events } = setup();
  const { PrimaryHeaderActions } = load("src/components/PrimaryHeaderActions.tsx");
  const buttons = (badges) =>
    PrimaryHeaderActions({
      badges,
      onSearch: () => events.push("search"),
      onMenu: () => events.push("menu"),
    }).props.children[1];
  const [search, menu] = buttons(["all-entries"]);
  assert.equal(search.props.accessibilityLabel, "전체 내역 검색");
  assert.equal(search.props.children[0].props.name, "search");
  assert.ok(search.props.accessibilityValue);
  assert.equal(menu.props.accessibilityValue, undefined);
  assert.ok(buttons(["all-menu"])[1].props.accessibilityValue);
  search.props.onPress();
  menu.props.onPress();
  assert.deepEqual(events, ["search", "menu"]);
});

for (const reduceMotion of [true, false]) {
  test(`search autofocus, clear, and close are separate with reduced motion ${reduceMotion}`, async () => {
    const { load, events, render, unmount } = setup(reduceMotion);
    const { EntrySearchHeader } = load("src/components/allEntries/EntrySearchHeader.tsx");
    const row = (value) =>
      render(() =>
        EntrySearchHeader({
          value,
          onChangeText: (text) => events.push(text),
          onClose: () => events.push("close"),
          filterButton: "filter",
        }),
      ).props.children.props.children;
    const [empty] = row("");
    const [, , input, clear] = empty.props.children;
    assert.equal(input.props.autoFocus, true);
    assert.equal(input.props.returnKeyType, "search");
    assert.equal(clear, null);
    await new Promise(setImmediate);
    assert.deepEqual(events, [reduceMotion ? 0 : "start"]);
    input.props.ref.current = { focus: () => events.push("focus") };
    input.props.onChangeText("커피");
    const [typed, close] = row("커피");
    assert.equal(typed.props.children.at(-1), "filter");
    typed.props.children[3].props.onPress();
    assert.deepEqual(events.slice(1), ["커피", "", "focus"]);
    close.props.onPress();
    unmount();
    assert.deepEqual(events.slice(-3), ["dismiss", "close", "stop"]);
  });
}
