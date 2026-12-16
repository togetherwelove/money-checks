const assert = require("node:assert/strict");
const { test } = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const flush = () => new Promise(setImmediate);

function details() {
  const h = hooks();
  const requests = [];
  const load = modules({
    react: h.react,
    "src/lib/ledgerEntries.ts": {
      fetchLedgerEntries: (bookId, date, _, { signal }) =>
        new Promise((resolve, reject) => requests.push({ bookId, date, signal, resolve, reject })),
    },
    "src/lib/logAppError.ts": { logAppError() {} },
    "src/lib/performanceTrace.ts": { createPerformanceTrace: () => () => {} },
  });
  const { useSelectedDateEntries } = load("src/hooks/ledgerScreenState/useSelectedDateEntries.ts");
  const { LedgerQueryConfig } = load("src/constants/ledgerQueries.ts");
  return {
    requests,
    limit: LedgerQueryConfig.selectedDateCacheSize,
    render: (signature = "old", day = "2026-12-14", book = "first") =>
      h.render(() => useSelectedDateEntries(book, day, signature)),
    unmount: h.unmount,
  };
}

test("a detail response ahead of the calendar cannot start a read loop", async () => {
  const ui = details();
  ui.render();
  ui.requests[0].resolve([{ id: "new" }]);
  await flush();
  for (let i = 0; i < 12; i++) {
    assert.equal(ui.render().selectedEntries[0].id, "new");
    await flush();
  }
  assert.equal(ui.requests.length, 1);
  ui.render("changed");
  assert.equal(ui.requests.length, 2);
  ui.requests[1].resolve([{ id: "updated" }]);
  await flush();
  assert.equal(ui.render("changed").selectedEntries[0].id, "updated");
  assert.equal(ui.render("").selectedEntries.length, 0);
  ui.render("changed");
  assert.equal(ui.requests.length, 3);
  ui.unmount();
  assert.equal(ui.requests[2].signal.aborted, true);
});

test("switching books cancels even a manual refresh and rejects late details", async () => {
  const ui = details();
  const refresh = ui.render().refreshSelectedDateEntries();
  assert.equal(ui.requests[0].signal.aborted, true);
  const other = () => ui.render("old", "2026-12-14", "second");
  assert.equal(other().selectedEntries.length, 0);
  assert.equal(ui.requests[1].signal.aborted, true);
  ui.requests[2].resolve([{ id: "second" }]);
  ui.requests[1].resolve([{ id: "first" }]);
  await refresh;
  await flush();
  assert.equal(other().selectedEntries[0].id, "second");
  assert.equal(ui.requests.length, 3);
  ui.unmount();
});

test("date details evict the oldest day and a failed read can be explicitly retried", async () => {
  const ui = details();
  const day = (n) => new Date(Date.UTC(2026, 0, n)).toISOString().slice(0, 10);
  const show = (n) => ui.render("summary", day(n));
  for (let i = 1; i <= ui.limit + 1; i++) {
    show(i);
    ui.requests.at(-1).resolve([{ id: String(i) }]);
    await flush();
    assert.equal(show(i).selectedEntries[0].id, String(i));
  }
  assert.equal(show(2).selectedEntries[0].id, "2");
  assert.equal(ui.requests.length, ui.limit + 1);
  assert.equal(show(1).selectedEntries.length, 0);
  ui.requests.at(-1).reject(new Error("offline"));
  await flush();
  const failed = show(1);
  assert.ok(failed.selectedEntriesError);
  assert.equal(ui.requests.length, ui.limit + 2);
  const retry = failed.refreshSelectedDateEntries();
  ui.requests.at(-1).resolve([{ id: "retried" }]);
  await retry;
  assert.equal(show(1).selectedEntries[0].id, "retried");
  ui.unmount();
});

test("badge events share one read per burst, queue one follow-up, and release pending work", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = hooks();
  const requests = [],
    callbacks = [],
    snapshots = [];
  let removed = 0,
    changeState;
  const channel = {
    on(_, filter, callback) {
      callbacks.push(callback);
      return this;
    },
    subscribe() {
      return this;
    },
  };
  const load = modules({
    react: h.react,
    "react-native": {
      AppState: {
        currentState: "active",
        addEventListener: (_, callback) => {
          changeState = callback;
          return {
            remove() {
              removed++;
            },
          };
        },
      },
    },
    "src/lib/logAppError.ts": { logAppError() {} },
    "src/lib/supabase.ts": {
      supabase: {
        channel: () => channel,
        removeChannel() {
          removed++;
        },
      },
    },
    "src/lib/notifications/notificationBadges.ts": {
      createEmptyNotificationBadgeSnapshot: () => ({}),
      readCachedNotificationBadgeSnapshot: () => null,
      writeCachedNotificationBadgeSnapshot: (_, value) => snapshots.push(value),
      fetchNotificationBadgeSnapshot: (signal) =>
        new Promise((resolve) => requests.push({ signal, resolve })),
    },
  });
  const { useNotificationBadges } = load("src/hooks/useNotificationBadges.ts");
  const { realtimeRefreshDelayMs, badgeWarmupDelayMs, widgetRefreshDelayMs } = load(
    "src/constants/ledgerQueries.ts",
  ).LedgerQueryConfig;
  const ui = h.render(() => useNotificationBadges("mock"));
  assert.ok(badgeWarmupDelayMs < widgetRefreshDelayMs);
  changeState("active");
  callbacks[0]();
  t.mock.timers.tick(badgeWarmupDelayMs - 1);
  assert.equal(requests.length, 0);
  t.mock.timers.tick(1);
  assert.equal(requests.length, 1);
  requests[0].resolve("initial");
  await flush();
  const burst = () => {
    for (let i = 0; i < 20; i++) callbacks[i % callbacks.length]();
    t.mock.timers.tick(realtimeRefreshDelayMs);
  };
  burst();
  assert.equal(requests.length, 2);
  burst();
  const pending = ui.refresh();
  assert.equal(requests.length, 2);
  requests[1].resolve("stale");
  await flush();
  assert.equal(requests.length, 3);
  requests[2].resolve("latest");
  await pending;
  assert.deepEqual(snapshots, ["initial", "latest"]);
  changeState("background");
  assert.equal(removed, 1);
  callbacks[0]();
  t.mock.timers.tick(widgetRefreshDelayMs);
  assert.equal(requests.length, 3);
  changeState("active");
  assert.equal(callbacks.length, 8);
  callbacks.at(-1)();
  t.mock.timers.tick(badgeWarmupDelayMs - 1);
  assert.equal(requests.length, 3);
  t.mock.timers.tick(1);
  requests[3].resolve("resumed");
  await flush();
  // A delayed event on the old channel cannot schedule another read.
  callbacks[0]();
  t.mock.timers.tick(widgetRefreshDelayMs);
  assert.equal(requests.length, 4);
  changeState("background");
  changeState("active");
  const manual = ui.refresh();
  assert.equal(requests.length, 5);
  t.mock.timers.tick(widgetRefreshDelayMs);
  assert.equal(requests.length, 5);
  callbacks.at(-1)();
  h.unmount();
  assert.equal(removed, 4);
  assert.ok(requests[4].signal.aborted);
  requests[4].resolve("too late");
  await manual;
  burst();
  assert.equal(requests.length, 5);
  assert.deepEqual(snapshots, ["initial", "latest", "resumed"]);
});
