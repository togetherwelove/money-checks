const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const positions = modules()("src/components/entryComposer/frequentEntryPositions.ts");
const { FrequentEntryDrag: drag } = modules()("src/constants/frequentEntries.ts");
const rows = [
  { y: 0, height: 60 },
  { y: 61, height: 100 },
  { y: 162, height: 60 },
];

test("the lifted row crosses the measured neighbour's midpoint even with different text heights", () => {
  const { frequentEntryPosition: at, frequentEntryShift: shift } = positions;
  assert.equal(at(rows, 0, 50).to, 0);
  assert.equal(at(rows, 0, 52).to, 1);
  assert.equal(at(rows, 2, -50).to, 2);
  assert.equal(at(rows, 2, -52).to, 1);
  assert.equal(at(rows, 1, -32).to, 0);
  assert.equal(at(rows, 1, 32).to, 2);
  assert.equal(at(rows, 1, -1000).offset, -61);
  assert.equal(at(rows, 1, 1000).offset, 61);
  assert.deepEqual(
    rows.map((_, i) => shift(i, 2, 0, 61)),
    [61, 61, 0],
  );
  assert.deepEqual(
    rows.map((_, i) => shift(i, 0, 2, 61)),
    [0, -61, -61],
  );
});

function gesture(y, time = 0, count = 1) {
  return { nativeEvent: { pageX: 100, pageY: y, timestamp: time, touches: Array(count) } };
}

function mount(layout = rows) {
  const state = hooks();
  let tick;
  const moves = [];
  const holds = [];
  const scrolls = [];
  class Value {
    constructor(value) {
      this.value = value;
    }
    setValue(value) {
      this.value = value;
    }
  }
  const load = modules(
    {
      react: { ...state.react, useLayoutEffect: state.react.useEffect },
      "react-native": { Animated: { Value } },
    },
    {
      setInterval: (fn) => {
        tick = fn;
        return 0;
      },
      clearInterval: () => {
        tick = undefined;
      },
    },
  );
  const { useFrequentEntryDrag } = load("src/components/entryComposer/useFrequentEntryDrag.ts");
  const props = { items: layout.map((_, id) => ({ id: String(id) })), open: true };
  const render = () => state.render(() => useFrequentEntryDrag(props.items, props.open));
  const list = render();
  layout.forEach((row, index) => list.measure(String(index), { nativeEvent: { layout: row } }));
  list.scroll.current = {
    measure: (done) => done(0, 0, 320, 400, 0, 100),
    scrollTo: ({ y }) => scrolls.push(y),
  };
  list.scrollProps.onContentSizeChange(320, 1000);
  function lift(index, y) {
    const handle = render().handle(
      index,
      () => holds.push(index),
      (to) => moves.push([index, to]),
    );
    assert.ok(handle.onStartShouldSetResponder());
    assert.ok(handle.onResponderGrant(gesture(y)));
    assert.equal(handle.onResponderTerminationRequest(), false);
    assert.equal(render().scrollProps.scrollEnabled, false);
    return handle;
  }
  return { props, render, lift, moves, holds, scrolls, timer: () => tick, unmount: state.unmount };
}

test("a handle only reorders on drop, in either direction, and holds do not reorder", () => {
  const { lift, moves, holds, render } = mount();
  const first = lift(0, 200);
  first.onResponderMove(gesture(332));
  assert.equal(render().preview.offset.value, 132);
  assert.equal(render().preview.to, 1);
  assert.deepEqual(moves, []);
  first.onResponderRelease(gesture(370, 700, 0));
  assert.equal(render().scrollProps.scrollEnabled, true);
  lift(2, 370).onResponderRelease(gesture(190, 700, 0));
  assert.deepEqual(moves, [
    [0, 2],
    [2, 0],
  ]);
  assert.deepEqual(holds, []);
  lift(1, 320).onResponderRelease(gesture(321, drag.holdMs, 0));
  lift(1, 320).onResponderRelease(gesture(321, 100, 0));
  const returned = lift(1, 320);
  returned.onResponderMove(gesture(380));
  returned.onResponderRelease(gesture(320, 900, 0));
  assert.deepEqual(holds, [1]);
  assert.equal(moves.length, 2);
});

test("interrupted or multi-touch drags cancel without saving or triggering removal", () => {
  for (const reason of [
    "rotation",
    "interrupted",
    "second touch",
    "closed",
    "changed",
    "unmounted",
  ]) {
    const { lift, render, moves, holds, props, unmount } = mount();
    const handle = lift(0, 200);
    handle.onResponderMove(gesture(340));
    if (reason === "rotation") render().scrollProps.onLayout();
    if (reason === "interrupted") handle.onResponderTerminate();
    if (reason === "second touch") handle.onResponderStart(gesture(340, 100, 2));
    if (reason === "closed") props.open = false;
    if (reason === "changed") props.items = props.items.slice(1);
    if (reason === "unmounted") unmount();
    else assert.equal(render().scrollProps.scrollEnabled, true);
    handle.onResponderRelease(gesture(340, 800, 0));
    assert.deepEqual(moves, [], reason);
    assert.deepEqual(holds, [], reason);
  }
});

test("edge scrolling tracks the finger past the viewport, stops at the saved list and cleans up", () => {
  const many = Array.from({ length: 12 }, (_, index) => ({ y: 60 * index, height: 60 }));
  const { lift, render, timer, moves, scrolls, unmount } = mount(many);
  const handle = lift(0, 170);
  handle.onResponderMove(gesture(490));
  const oldTick = timer();
  assert.ok(oldTick);
  for (let i = 0; i < 100 && timer(); i++) timer()();
  assert.equal(timer(), undefined);
  assert.equal(render().preview.to, many.length - 1);
  assert.ok(scrolls.length > 0 && scrolls.at(-1) < 600);
  handle.onResponderRelease(gesture(490, 1000, 0));
  assert.deepEqual(moves, [[0, many.length - 1]]);
  const last = lift(11, 460);
  last.onResponderMove(gesture(110));
  const up = timer();
  const before = scrolls.at(-1);
  up();
  assert.ok(scrolls.at(-1) < before);
  oldTick();
  assert.equal(timer(), up);
  unmount();
  assert.equal(timer(), undefined);
  up();
  assert.equal(timer(), undefined);
});
