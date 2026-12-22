const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

function setup(initial = {}) {
  const state = hooks();
  const calls = [];
  const params = { scope: "book:date-a", focused: true, loading: false, count: 20, ...initial };
  const list = {
    clientHeight: 300,
    scrollHeight: 900,
    scrollTo: (options) => calls.push(["top", { ...options }]),
    scrollToEnd: (options) => calls.push(["end", { ...options }]),
  };
  const load = modules({
    react: { ...state.react, useLayoutEffect: state.react.useEffect },
    "@react-navigation/native": { useIsFocused: () => params.focused },
  });
  const { useEntryAppendScroll } = load("src/hooks/useEntryAppendScroll.ts");
  const render = () =>
    state.render(() => {
      const scroll = useEntryAppendScroll(params.scope, params.loading, params.count, params.offer);
      scroll.ref.current = list;
      return scroll;
    });
  const measure = () => {
    const scroll = render();
    scroll.onLayout({ nativeEvent: { layout: { height: list.clientHeight } } });
    scroll.onContentSizeChange(400, list.scrollHeight);
    return scroll;
  };
  return { params, list, calls, render, measure, unmount: state.unmount };
}

const bottom = ["end", { animated: false }];

test("the first layout starts at the bottom without a top reset, animation or delayed replay", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ui = setup();
  ui.render();
  assert.deepEqual(ui.calls, [bottom]);
  ui.measure();
  t.mock.timers.runAll();
  assert.deepEqual(ui.calls, [bottom]);
  ui.unmount();
});

test("switching day or book and returning to the tab works even when all lists have the same height", () => {
  const ui = setup();
  ui.measure();
  ui.params.scope = "book:date-b";
  ui.render();
  ui.params.scope = "other-book:date-b";
  ui.render();
  assert.deepEqual(ui.calls, [bottom, bottom, bottom]);
  ui.params.focused = false;
  ui.params.scope = "other-book:date-c";
  ui.measure();
  assert.equal(ui.calls.length, 3);
  ui.params.focused = true;
  ui.measure();
  assert.deepEqual(ui.calls, [bottom, bottom, bottom, bottom]);
  ui.unmount();
});

test("empty, short and loading lists stay still and deferred data is positioned as soon as it is ready", () => {
  const ui = setup({ count: 0 });
  ui.measure();
  ui.params.loading = true;
  ui.params.count = 10;
  ui.measure();
  ui.params.loading = false;
  ui.list.scrollHeight = ui.list.clientHeight;
  ui.measure();
  assert.deepEqual(ui.calls, []);
  ui.params.scope = "long-date";
  ui.params.loading = true;
  ui.list.scrollHeight = 900;
  ui.measure();
  assert.deepEqual(ui.calls, []);
  ui.params.loading = false;
  ui.render();
  assert.deepEqual(ui.calls, [bottom]);
  ui.unmount();
});

test("a compact window reveals a late inline clipboard offer until the user scrolls", () => {
  const ui = setup({ count: 0 });
  ui.measure();
  assert.deepEqual(ui.calls, []);
  ui.params.offer = true;
  ui.measure();
  assert.deepEqual(ui.calls, [bottom]);
  ui.measure().onTouchStart();
  ui.list.scrollHeight += 60;
  ui.measure();
  assert.deepEqual(ui.calls, [bottom]);
  ui.unmount();
});

test("late measurements keep the bottom visible without repeating identical offsets", () => {
  const ui = setup();
  ui.list.clientHeight = 0;
  const scroll = ui.measure();
  ui.list.scrollHeight = 0;
  ui.list.clientHeight = 300;
  scroll.onLayout();
  assert.deepEqual(ui.calls, []);
  ui.list.scrollHeight = 900;
  scroll.onContentSizeChange();
  assert.deepEqual(ui.calls, [bottom]);
  ui.list.clientHeight = 250;
  ui.measure();
  ui.list.scrollHeight = 950;
  ui.measure();
  ui.measure();
  assert.deepEqual(ui.calls, [bottom, bottom, bottom]);
  ui.unmount();
});

test("manual scrolling, touch and pull-to-refresh take precedence over pending and later positioning", () => {
  for (const action of ["onTouchStart", "onScrollBeginDrag", "cancelPendingScroll"]) {
    const ui = setup({ loading: true });
    ui.measure()[action]();
    ui.params.loading = false;
    ui.measure();
    assert.deepEqual(ui.calls, []);
    ui.params.scope = "next-date";
    ui.measure()[action]();
    ui.list.scrollHeight += 80;
    ui.measure();
    assert.deepEqual(ui.calls, [bottom]);
    ui.unmount();
  }
});

test("sync, refresh and unmount never pull an existing list back to the bottom", () => {
  const ui = setup();
  ui.measure();
  ui.params.count++;
  ui.list.scrollHeight += 60;
  ui.measure();
  assert.deepEqual(ui.calls, [bottom]);
  ui.params.scope = "new-date";
  ui.render();
  ui.params.loading = true;
  ui.render();
  ui.params.loading = false;
  ui.list.scrollHeight += 50;
  ui.measure();
  assert.deepEqual(ui.calls, [bottom, bottom]);
  ui.params.scope = "last-date";
  const scroll = ui.measure();
  ui.unmount();
  ui.list.scrollHeight += 60;
  scroll.onContentSizeChange();
  assert.deepEqual(ui.calls, [bottom, bottom, bottom]);
});

test("changing books uses the new book's content for the initial bottom position", async () => {
  const state = hooks();
  const ui = setup();
  const data = {
    first: [{ id: "short" }],
    second: Array.from({ length: 12 }, (_, index) => ({ id: String(index) })),
  };
  const load = modules({
    react: state.react,
    "src/lib/ledgerEntries.ts": { fetchLedgerEntries: async (book) => data[book] },
    "src/lib/logAppError.ts": { logAppError() {} },
    "src/lib/performanceTrace.ts": { createPerformanceTrace: () => () => {} },
  });
  const { useSelectedDateEntries } = load("src/hooks/ledgerScreenState/useSelectedDateEntries.ts");
  const { buildLedgerEntryListSignature } = load("src/utils/ledgerEntrySignature.ts");
  const date = "2026-12-14";
  const renderBook = (book) =>
    state.render(() => {
      const { selectedEntries, isLoadingSelectedDateEntries } = useSelectedDateEntries(
        book,
        date,
        buildLedgerEntryListSignature(data[book]),
      );
      ui.params.scope = `${book}:${date}`;
      ui.params.count = selectedEntries.length;
      ui.params.loading = isLoadingSelectedDateEntries;
      ui.list.scrollHeight = selectedEntries.length > 1 ? 900 : 300;
      ui.measure();
    });
  for (const book of ["first", "second"]) {
    renderBook(book);
    await new Promise(setImmediate);
    renderBook(book);
  }
  assert.equal(ui.params.count, data.second.length);
  assert.deepEqual(ui.calls, [bottom]);
  state.unmount();
  ui.unmount();
});
