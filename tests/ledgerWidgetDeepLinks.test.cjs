const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const flush = () => new Promise(setImmediate);

function setup() {
  let h = hooks();
  const initial = Promise.withResolvers();
  const taps = [],
    listeners = new Set(),
    errors = [],
    requests = [];
  let reads = 0;
  const load = modules({
    react: {
      useRef: (...args) => h.react.useRef(...args),
      useCallback: (...args) => h.react.useCallback(...args),
      useLayoutEffect: (...args) => h.react.useEffect(...args),
      useEffect: (...args) => h.react.useEffect(...args),
    },
    "react-native": {
      Linking: {
        getInitialURL() {
          reads++;
          return initial.promise;
        },
        addEventListener(event, callback) {
          assert.equal(event, "url");
          listeners.add(callback);
          return { remove: () => listeners.delete(callback) };
        },
      },
    },
    "src/lib/logAppError.ts": { logAppError: (...args) => errors.push(args) },
  });
  const { LedgerWidgetDeepLinks: urls } = load("src/constants/widget.ts");
  const { useLedgerWidgetDeepLinks } = load("src/hooks/useLedgerWidgetDeepLinks.ts");
  const render = (label, enabled = true, deferOpen = false) =>
    h.render(() =>
      useLedgerWidgetDeepLinks({
        enabled,
        deferOpen,
        onOpenClipboardImport: async (signal) => {
          requests.push(signal);
          taps.push(label + "-clipboard");
        },
        onOpenEntry: () => taps.push(label + "-entry"),
      }),
    );
  return {
    urls,
    initial,
    listeners,
    taps,
    errors,
    requests,
    render,
    unmount: () => h.unmount(),
    remount: () => {
      h.unmount();
      h = hooks();
    },
    reads: () => reads,
    tap: (url) => {
      for (const callback of listeners) callback({ url });
    },
  };
}

test("one widget launch uses the latest callbacks across rerenders, pauses and sign-in remounts", async () => {
  const ui = setup();
  ui.render("busy", false);
  assert.equal(ui.reads(), 0);
  ui.render("first");
  const listener = [...ui.listeners][0];
  ui.render("second");
  ui.render("latest");
  assert.equal([...ui.listeners][0], listener);
  ui.initial.resolve(ui.urls.entry);
  await flush();
  ui.render("paused", false);
  assert.equal(ui.listeners.size, 0);
  ui.render("again");
  await flush();
  ui.remount();
  ui.render("remount");
  await flush();
  assert.equal(ui.reads(), 1);
  assert.deepEqual(ui.taps, ["latest-entry"]);
  ui.tap(ui.urls.entry);
  ui.tap(ui.urls.entry);
  ui.tap(ui.urls.clipboard);
  assert.deepEqual(ui.taps, [
    "latest-entry",
    "remount-entry",
    "remount-entry",
    "remount-clipboard",
  ]);
  ui.unmount();
  assert.equal(ui.listeners.size, 0);
});

test("a tap while the launch URL is pending takes precedence and never replays the initial action", async () => {
  for (const action of ["clipboard", "entry"]) {
    const ui = setup();
    ui.render("ready");
    ui.tap(ui.urls[action]);
    ui.initial.resolve(ui.urls.entry);
    await flush();
    assert.deepEqual(ui.taps, ["ready-" + action]);
    ui.unmount();
  }
});

test("a temporarily disabled widget defers launch until ready and unmount cancels pending work", async () => {
  for (const resume of [true, false]) {
    const ui = setup();
    ui.render("first");
    if (resume) ui.render("blocked", false);
    else ui.unmount();
    ui.initial.resolve(ui.urls.clipboard);
    await flush();
    assert.deepEqual(ui.taps, []);
    if (resume) {
      ui.render("resumed");
      await flush();
      assert.deepEqual(ui.taps, ["resumed-clipboard"]);
      ui.unmount();
    }
    assert.equal(ui.reads(), 1);
    assert.equal(ui.listeners.size, 0);
  }
});

test("link lookup failure never logs the URL or prevents a later valid tap", async () => {
  const ui = setup();
  ui.render("ready");
  ui.initial.reject({ message: "private launch URL" });
  await flush();
  ui.tap("https://example.invalid");
  ui.tap(ui.urls.clipboard);
  assert.deepEqual(ui.taps, ["ready-clipboard"]);
  assert.equal(ui.errors.length, 1);
  assert.doesNotMatch(JSON.stringify(ui.errors), /private/);
  ui.unmount();
});

test("a widget tap waits through sheet dismissal and runs once with the current book", async () => {
  const ui = setup();
  ui.render("open", true, true);
  ui.tap(ui.urls.entry);
  ui.initial.resolve(ui.urls.entry);
  await flush();
  ui.render("closing", true, true);
  ui.tap(ui.urls.clipboard);
  ui.tap("https://example.invalid");
  assert.deepEqual(ui.taps, []);
  ui.render("loading", false);
  ui.render("new");
  ui.render("rerender");
  assert.deepEqual(ui.taps, ["new-clipboard"]);
  assert.equal(ui.listeners.size, 1);
  ui.unmount();
});

test("a deferred launch opens after dismissal and is discarded on sign-out", async () => {
  for (const signOut of [false, true]) {
    const ui = setup();
    ui.render("covered", true, true);
    ui.initial.resolve(ui.urls.entry);
    await flush();
    assert.deepEqual(ui.taps, []);
    if (signOut) ui.remount();
    ui.render("ready");
    await flush();
    assert.deepEqual(ui.taps, signOut ? [] : ["ready-entry"]);
    ui.unmount();
  }
});

test("a pending clipboard import expires when a sheet takes over, a newer tap arrives or the app unmounts", () => {
  const ui = setup();
  ui.render("ready");
  ui.tap(ui.urls.clipboard);
  assert.equal(ui.requests[0].aborted, false);
  ui.render("covered", true, true);
  assert.equal(ui.requests[0].aborted, true);
  ui.render("ready");
  ui.tap(ui.urls.clipboard);
  ui.tap(ui.urls.entry);
  assert.equal(ui.requests[1].aborted, true);
  ui.tap(ui.urls.clipboard);
  ui.unmount();
  assert.equal(ui.requests[2].aborted, true);
});
