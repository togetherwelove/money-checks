const assert = require("node:assert/strict");
const test = require("node:test");
const { entry, hooks, modules } = require("./annualReportHelpers.cjs");

const flush = () => new Promise(setImmediate);

function setup() {
  const h = hooks();
  const requests = [],
    edits = [],
    messages = [];
  const load = modules({
    react: { ...h.react, useLayoutEffect: h.react.useEffect },
    "src/lib/ledgerEntries.ts": {
      fetchLedgerEntries(book, from, to, { signal }) {
        const request = Promise.withResolvers();
        requests.push({ ...request, book, from, to, signal });
        return request.promise;
      },
    },
    "src/lib/nativeToast.ts": { showNativeToast: (message) => messages.push(message) },
    "src/lib/logAppError.ts": { logAppError() {} },
  });
  const { useEntryEditRequest } = load("src/hooks/useEntryEditRequest.ts");
  const render = (book, screen = "all-entries", ready = true) =>
    h.render(() => useEntryEditRequest(book, screen, ready));
  const edit = (id, book, screen, ready) => {
    render(book, screen, ready).loadEntryForEdit(entry(id), (item) => edits.push(item));
    return render(book, screen, ready);
  };
  return { render, edit, requests, edits, messages, unmount: h.unmount };
}

test("switching books, leaving the list or unmounting cancels an edit and releases the UI", async () => {
  for (const next of ["book", "back", "unmount"]) {
    const ui = setup();
    ui.edit("first", "a");
    assert.equal(ui.render("a").isLoadingEntryForEdit, true);
    if (next === "unmount") ui.unmount();
    else {
      const screen = next === "book" ? ui.render("b") : ui.render("a", "calendar");
      assert.equal(screen.isLoadingEntryForEdit, false);
      ui.render("a");
    }
    const request = ui.requests[0];
    assert.equal(request.signal.aborted, true);
    if (next === "back") request.reject(new Error("aborted"));
    else request.resolve([entry("first")]);
    await flush();
    assert.deepEqual(ui.edits, []);
    assert.deepEqual(ui.messages, []);
    if (next !== "unmount") ui.unmount();
  }
});

test("only the last selection opens and a stale response cannot clear its loading state", async () => {
  const ui = setup();
  ui.edit("first", "a", "charts");
  ui.edit("second", "a", "charts");
  const [old, current] = ui.requests;
  assert.equal(old.signal.aborted, true);
  old.resolve([entry("first")]);
  await flush();
  assert.equal(ui.render("a", "charts").isLoadingEntryForEdit, true);
  const latest = entry("second", { amount: 500 });
  assert.deepEqual([current.book, current.from, current.to], ["a", latest.date, latest.date]);
  current.resolve([entry("first"), latest]);
  await flush();
  assert.deepEqual(ui.edits, [latest]);
  assert.deepEqual(ui.messages, []);
  assert.equal(ui.render("a", "charts").isLoadingEntryForEdit, false);
  ui.unmount();
});

test("a missing or failed entry reports the error and allows a retry", async () => {
  const ui = setup();
  ui.edit("first", undefined);
  assert.equal(ui.requests.length, 0);
  ui.edit("first", "a");
  ui.requests[0].resolve([]);
  await flush();
  ui.edit("first", "a");
  ui.requests[1].reject(new Error("offline"));
  await flush();
  assert.equal(ui.messages.length, 2);
  assert.equal(ui.render("a").isLoadingEntryForEdit, false);
  ui.edit("first", "a");
  ui.requests[2].resolve([entry("first")]);
  await flush();
  assert.equal(ui.edits.length, 1);
  ui.unmount();
});

test("a tap during a same-book refresh opens once when ready, unless the list was left", async () => {
  for (const leave of [false, true]) {
    const ui = setup();
    ui.edit("first", "a", "all-entries", false);
    assert.equal(ui.requests.length, 0);
    if (leave) ui.render("a", "calendar", false);
    ui.render("a");
    assert.equal(ui.requests.length, leave ? 0 : 1);
    if (!leave) {
      ui.render("a", "all-entries", false);
      const old = ui.requests[0];
      assert.equal(old.signal.aborted, true);
      old.resolve([entry("first")]);
      await flush();
      assert.equal(ui.edits.length, 0);
      ui.render("a");
      const latest = entry("first", { amount: 300 });
      ui.requests[1].resolve([latest]);
      await flush();
      assert.deepEqual(ui.edits, [latest]);
    }
    assert.deepEqual(ui.messages, []);
    ui.unmount();
  }
});
