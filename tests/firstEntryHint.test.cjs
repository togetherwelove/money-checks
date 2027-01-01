const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const settle = () => new Promise((resolve) => setImmediate(resolve));
function setup(tutorial = new Map()) {
  const requests = [];
  const storage = new Map();
  const ui = hooks();
  const load = modules({
    react: ui.react,
    "react-native": { StyleSheet: { create: (style) => style }, Text: "Text" },
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
    "src/contexts/AppGuides.ts": { useAppGuides: () => ({ tutorial }) },
    "src/lib/appStorage.ts": {
      appStorage: { getItem: (key) => storage.get(key), setItem: (k, v) => storage.set(k, v) },
    },
    "src/lib/ledgerEntries.ts": {
      fetchFirstLedgerEntryDate: (bookId, signal) =>
        new Promise((resolve, reject) => requests.push({ bookId, signal, resolve, reject })),
    },
  });
  const { FirstEntryHint } = load("src/components/tutorial/FirstEntryHint.tsx");
  const render = (footerHeight = 78) =>
    ui.render(() => FirstEntryHint({ bookId: "sample", footerHeight }));
  return { render, requests, storage, unmount: ui.unmount };
}

test("new book gets a non-blocking, remotely worded hint only after measurement and confirmation", async () => {
  const ui = setup(new Map([["calendar.append", { title: "첫 기록", body: "등록 안내" }]]));
  assert.equal(ui.render(0), null);
  await settle();
  assert.equal(ui.requests.length, 0);
  assert.equal(ui.render(), null);
  await settle();
  assert.equal(ui.requests[0].bookId, "sample");
  ui.requests[0].resolve(null);
  await settle();
  const tip = ui.render();
  assert.equal(tip.props.children, "첫 기록");
  assert.equal(tip.props.accessibilityLabel, "등록 안내");
  assert.equal(tip.props.pointerEvents, "none");
  assert.equal(ui.storage.size, 0);
  tip.props.onLayout();
  assert.equal(ui.storage.size, 1);
  assert.deepEqual([...ui.storage.values()], ["true"]);
  assert.ok(ui.render(94).props.style.at(-1).bottom > 94);
  ui.unmount();
});

test("a book with older entries never gets the first-entry hint on an empty month", async () => {
  const ui = setup();
  ui.render();
  await settle();
  ui.requests[0].resolve("2024-02-28");
  await settle();
  assert.equal(ui.render(), null);
  assert.equal(ui.storage.size, 1);
  ui.unmount();
});

test("hidden guides skip the network and failed or dismissed checks do not consume the hint", async () => {
  const hidden = setup(new Map([["calendar.append", null]]));
  assert.equal(hidden.render(), null);
  await settle();
  assert.equal(hidden.requests.length, 0);
  hidden.unmount();
  const failed = setup();
  failed.render();
  await settle();
  failed.requests[0].reject(new Error("offline"));
  await settle();
  assert.equal(failed.render(), null);
  assert.equal(failed.storage.size, 0);
  failed.unmount();
  const closed = setup();
  closed.render();
  await settle();
  closed.unmount();
  assert.ok(closed.requests[0].signal.aborted);
  assert.equal(closed.storage.size, 0);
});
