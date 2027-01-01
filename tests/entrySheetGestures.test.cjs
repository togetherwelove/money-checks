const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, native, nodes, renderTree } = require("./settingsViews.cjs");

function setup(window = { width: 390, height: 844 }) {
  const ui = hooks();
  const events = [];
  const offset = {
    value: 0,
    setValue(y) {
      this.value = y;
    },
    stopAnimation() {},
  };
  const load = loadSettings(
    {
      react: { ...ui.react, useLayoutEffect: ui.react.useEffect },
      "react-native": {
        ...native,
        Modal: "Modal",
        Keyboard: { dismiss() {} },
        useWindowDimensions: () => window,
        useAnimatedValue: () => offset,
        Animated: {
          View: "Sheet",
          spring: (value, config) => ({ start: () => value.setValue(config.toValue) }),
        },
        PanResponder: { create: (config) => ({ panHandlers: config }) },
      },
      "react-native-safe-area-context": { SafeAreaProvider: "Provider", SafeAreaView: "Safe" },
      "react-native-root-siblings": { RootSiblingParent: "ToastHost" },
      "../KeyboardAwareScrollView": { KeyboardAwareScrollView: "Scroll" },
      "./AdaptivePage": { AdaptivePage: "Page" },
      "../../lib/screenTutorial": {},
    },
    "ios",
  );
  const { EntryComposerSheet } = load("src/components/entryComposer/EntryComposerSheet.tsx");
  const props = {
    visible: true,
    header: "header",
    children: "categories",
    saving: false,
    isNewEntry: false,
    onClose: () => events.push("close"),
    onDismiss: () => events.push("dismiss"),
  };
  function render() {
    const tree = ui.render(() => renderTree(EntryComposerSheet(props)));
    const list = nodes(tree);
    const header = list.find((node) => node.props.children === props.header);
    const body = list.find((node) => node.type === "Scroll");
    assert.deepEqual(
      list.filter((node) => node.props.onMoveShouldSetPanResponderCapture),
      [header],
    );
    assert.equal(body.props.children, props.children);
    return { frame: tree.props, header: header.props, scroll: body.props, list };
  }
  return { props, render, offset, events, unmount: ui.unmount };
}

const down = { dy: 130, dx: 0, vy: 0, numberActiveTouches: 1 };

test("iOS entry uses a fixed modal with a header-only swipe, never a native pan around the grid", () => {
  const ui = setup();
  for (const dragging of [false, true, false]) {
    ui.props.draggingCategory = dragging;
    const { frame, header, scroll } = ui.render();
    assert.equal(frame.presentationStyle, "overFullScreen");
    assert.equal(frame.transparent, true);
    assert.notEqual(frame.allowSwipeDismissal, true);
    assert.equal(header.onStartShouldSetPanResponder(null, down), !dragging);
    assert.equal(header.onMoveShouldSetPanResponderCapture(null, down), !dragging);
    assert.equal(scroll.scrollEnabled, !dragging);
    if (dragging) {
      assert.equal(header.pointerEvents, "none");
      frame.onRequestClose?.();
      header.onPanResponderGrant();
      header.onPanResponderMove(null, down);
      assert.equal(ui.offset.value, 0);
      header.onPanResponderRelease(null, down);
    }
  }
  assert.deepEqual(ui.events, []);
  ui.unmount();
});

test("only an intentional header swipe asks to close the current draft", () => {
  const ui = setup();
  const { header } = ui.render();
  for (const change of [{ dy: -120 }, { dx: 160 }, { dy: 2 }, { numberActiveTouches: 2 }]) {
    assert.equal(header.onMoveShouldSetPanResponderCapture(null, { ...down, ...change }), false);
  }
  for (const change of [{ dy: 0 }, { dy: 3, vy: 2 }, { dx: 150 }, { dy: -100 }]) {
    const gesture = { ...down, ...change };
    header.onPanResponderGrant();
    header.onPanResponderMove(null, gesture);
    assert.equal(ui.offset.value, 0);
    header.onPanResponderRelease(null, gesture);
  }
  header.onPanResponderGrant();
  header.onPanResponderMove(null, down);
  assert.equal(ui.offset.value, down.dy);
  header.onPanResponderTerminate();
  header.onPanResponderRelease(null, down);
  assert.equal(ui.offset.value, 0);
  header.onPanResponderGrant();
  header.onPanResponderStart(null, { numberActiveTouches: 2 });
  header.onPanResponderRelease(null, down);
  assert.deepEqual(ui.events, []);
  ui.props.requiresCloseConfirmation = true;
  ui.props.onClose = () => ui.events.push("confirm");
  const next = ui.render();
  next.header.onPanResponderGrant();
  next.header.onPanResponderRelease(null, down);
  assert.deepEqual(ui.events, ["confirm"]);
  assert.equal(ui.offset.value, 0);
  assert.equal(ui.render().frame.visible, true);
  ui.unmount();
});

test("a lock interrupts an in-flight pull and a stale release cannot dismiss the sheet", () => {
  for (const lock of ["saving", "draggingCategory"]) {
    const ui = setup();
    const { header } = ui.render();
    header.onPanResponderGrant();
    header.onPanResponderMove(null, down);
    ui.props[lock] = true;
    ui.render();
    assert.equal(ui.offset.value, 0);
    assert.equal(header.onStartShouldSetPanResponder(null, down), false);
    header.onPanResponderMove(null, down);
    header.onPanResponderRelease(null, down);
    assert.equal(ui.offset.value, 0);
    assert.deepEqual(ui.events, []);
    ui.props[lock] = false;
    const next = ui.render();
    next.header.onPanResponderGrant();
    next.header.onPanResponderRelease(null, down);
    assert.deepEqual(ui.events, ["close"]);
    next.frame.onDismiss();
    assert.deepEqual(ui.events, ["close", "dismiss"]);
    ui.unmount();
  }
});

test("a floating iPad entry blocks outside presses during reordering, then accepts them again", () => {
  const ui = setup({ width: 1024, height: 768 });
  for (const dragging of [true, false]) {
    ui.props.draggingCategory = dragging;
    const { list } = ui.render();
    const outside = list.find((node) => node.type === "Pressable");
    assert.equal(outside.props.accessible, false);
    outside.props.onPress?.();
    assert.equal(ui.events.length, dragging ? 0 : 1);
  }
  ui.unmount();
});
