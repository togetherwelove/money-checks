const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

function setup(reduceMotion = false, glassAvailable = true) {
  const h = hooks();
  const events = [];
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: h.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "expo-glass-effect": {
      GlassView: "Glass",
      isLiquidGlassAvailable: () => glassAvailable,
      isGlassEffectAPIAvailable: () => glassAvailable,
    },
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

test("search and menu share one interactive capsule and keep the search close button height", () => {
  const { load, render, unmount } = setup();
  const { PrimaryHeaderActions } = load("src/components/PrimaryHeaderActions.tsx");
  const { EntrySearchHeader } = load("src/components/allEntries/EntrySearchHeader.tsx");
  const actions = PrimaryHeaderActions({});
  const glass = actions.type(actions.props);
  assert.equal(glass.type, "Glass");
  assert.equal(glass.props.isInteractive, true);
  assert.equal(glass.props.glassEffectStyle, "regular");
  assert.notEqual(glass.props.pointerEvents, "none");
  assert.equal(glass.props.children.length, 2);
  assert.equal(Object.assign({}, ...glass.props.style).borderRadius, 22);
  const header = render(() => EntrySearchHeader({ value: "" })).props;
  assert.equal(header.pointerEvents, "box-none");
  assert.equal(header.children.props.pointerEvents, "box-none");
  assert.equal(header.style.backgroundColor, undefined);
  const [field, capsule] = header.children.props.children;
  const input = field.props.children.find((child) => child?.type === "Input");
  assert.equal(input.props.placeholder, "내용·메모·금액");
  assert.equal(input.props.accessibilityLabel, "내용·메모·금액 검색");
  const fieldBackground = field.props.children[0];
  const fieldGlass = fieldBackground.type(fieldBackground.props);
  assert.equal(fieldGlass.props.pointerEvents, "none");
  assert.ok(!fieldGlass.props.isInteractive);
  const closeGlass = capsule.type(capsule.props);
  assert.equal(closeGlass.type, "Glass");
  assert.equal(closeGlass.props.isInteractive, true);
  assert.notEqual(closeGlass.props.pointerEvents, "none");
  const close = closeGlass.props.children;
  assert.equal(close.type, "Button");
  assert.equal(close.props.accessibilityLabel, "검색 닫기");
  assert.equal(close.props.children.props.name, "x");
  const closeHeight = close.props.style.height;
  assert.equal(closeHeight, 44);
  assert.equal(close.props.style.width, closeHeight);
  assert.equal(Object.assign({}, ...closeGlass.props.style).borderRadius, closeHeight / 2);
  for (const button of glass.props.children) {
    assert.equal(button.type, "Button");
    assert.equal(button.props.style.height, closeHeight);
    assert.equal(button.props.style.width, 44);
  }
  unmount();
});

test("the header keeps one translucent surface and independent press feedback without Liquid Glass", () => {
  const { load } = setup(false, false);
  const { PrimaryHeaderActions } = load("src/components/PrimaryHeaderActions.tsx");
  const actions = PrimaryHeaderActions({});
  const group = actions.type(actions.props);
  assert.equal(group.type, "View");
  const style = Object.assign({}, ...group.props.style);
  assert.equal(
    style.backgroundColor,
    load("src/constants/colors.ts").getAppColors().floatingToolbarSurface,
  );
  assert.equal(style.opacity, undefined);
  for (const button of group.props.children) {
    const pressed = Object.assign({}, ...button.props.style({ pressed: true }));
    assert.ok(pressed.opacity < 1);
  }
});

test("search and close share a translucent fallback while keeping keyboard and press feedback", () => {
  const { load, events, render, unmount } = setup(false, false);
  const { EntrySearchHeader } = load("src/components/allEntries/EntrySearchHeader.tsx");
  const [field, capsule] = render(() =>
    EntrySearchHeader({ value: "", onClose: () => events.push("close") }),
  ).props.children.props.children;
  const surface = capsule.type(capsule.props);
  assert.equal(surface.type, "View");
  const backdrop = field.props.children[0];
  const shape = backdrop.type(backdrop.props);
  const fieldStyle = Object.assign({}, ...shape.props.style);
  const closeStyle = Object.assign({}, ...surface.props.style);
  assert.match(fieldStyle.backgroundColor, /rgba\(.+, 0\.\d+\)/);
  assert.equal(fieldStyle.backgroundColor, closeStyle.backgroundColor);
  assert.equal(closeStyle.opacity, undefined);
  assert.equal(shape.props.pointerEvents, "none");
  const close = surface.props.children;
  assert.ok(Object.assign({}, ...close.props.style({ pressed: true })).opacity < 1);
  close.props.onPress();
  assert.deepEqual(events, ["dismiss", "close"]);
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
    }).props.children;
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
    const [typed, capsule] = row("커피");
    assert.equal(typed.props.children.at(-1), "filter");
    typed.props.children[3].props.onPress();
    assert.deepEqual(events.slice(1), ["커피", "", "focus"]);
    capsule.props.children.props.onPress();
    unmount();
    assert.deepEqual(events.slice(-3), ["dismiss", "close", "stop"]);
  });
}
