const assert = require("node:assert/strict");
const { test } = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const flush = () => new Promise(setImmediate);

test("whole-book reads only run on the all-period chart; preloading and hidden charts make none", async () => {
  const h = hooks();
  const reads = [],
    totals = [];
  let cache = {},
    invalidate,
    bookId = "book";
  const load = modules({
    react: h.react,
    "react-native": { useWindowDimensions: () => ({ fontScale: 1 }) },
    "./useTrackedTask": { useTrackedTask: () => ({ taskCount: 0 }) },
    "./ledgerScreenState/ledgerEntryActions": { createLedgerEntryActions: () => ({}) },
    "../constants/textLayout": { resolveTextScale: () => 1, AppTextScale: { compact: 1 } },
    "../lib/ledgerEditability": { isLedgerBookEditableWithinPlanLimit: () => true },
    "../lib/ledgerEntries": {
      fetchLedgerEntriesSummary: (book, from, to, signal) =>
        new Promise((resolve) => reads.push({ book, from, to, signal, resolve })),
    },
    "../lib/logAppError": { logAppError() {} },
    "../lib/ledgerBookSummary": {
      fetchLedgerBookTotalSummary: (book, filter) => {
        totals.push({ book, ...filter });
        return Promise.resolve({ totalIncome: 1, totalExpense: 0, balance: 1 });
      },
    },
    "./ledgerScreenState/calendarMonthData": {
      getMonthPageFromCache: () => ({}),
      getMonthlyInsightsFromCache: () => ({}),
      getMonthlyLedgerFromCache: () => ({}),
      getChartMonthDataFromCache: (_, month, options) => ({ month, rows: options.allEntries }),
    },
    "./ledgerScreenState/useActiveLedgerBook": {
      useActiveLedgerBook: () => ({ activeBook: { id: bookId } }),
    },
    "./ledgerScreenState/useLedgerJoinRequests": { useLedgerJoinRequests: () => ({}) },
    "./ledgerScreenState/useSelectedDateEntries": { useSelectedDateEntries: () => ({}) },
    "./ledgerScreenState/useLedgerEntries": {
      useLedgerEntries: (_book, _month, _boot, onChange) => {
        invalidate = onChange;
        return { entryCache: cache, entries: [], isLoadingChartEntries: false };
      },
    },
  });
  const { useLedgerScreenState } = load("src/hooks/useLedgerScreenState.ts");
  const render = (isChartVisible, calendarSummaryMode = "all") =>
    h.render(() =>
      useLedgerScreenState({ user: { id: "mock" } }, { isChartVisible, calendarSummaryMode }),
    );
  render(false);
  cache = { "2026-10": [{ id: "a" }] };
  render(false);
  assert.equal(reads.length, 0);
  assert.equal(totals.length, 1);
  assert.equal(render(true).isLoadingChartEntries, true);
  assert.equal(reads.length, 1);
  cache = { ...cache, "2026-11": [{ id: "b" }] };
  render(true);
  assert.equal(reads.length, 1);
  assert.equal(totals.length, 1);
  invalidate();
  render(true);
  assert.equal(totals.length, 2);
  assert.equal(totals[0].signal.aborted, true);
  assert.equal(reads[0].signal.aborted, true);
  reads[1].resolve([{ id: "current" }]);
  reads[0].resolve([{ id: "late" }]);
  await flush();
  const result = render(true);
  assert.equal(result.currentChartMonth.rows[0].id, "current");
  assert.equal(result.isLoadingChartEntries, false);
  bookId = "another";
  const nextBook = render(true);
  assert.equal(nextBook.currentChartMonth.rows.length, 0);
  assert.equal(nextBook.isLoadingChartEntries, true);
  assert.equal(reads[2].book, bookId);
  assert.equal(reads[1].signal.aborted, true);
  render(false);
  assert.equal(reads[2].signal.aborted, true);
  invalidate();
  render(false);
  assert.equal(reads.length, 3);
  assert.equal(totals.length, 4);
  render(true, "monthly");
  assert.equal(reads.length, 3);
  assert.equal(totals.at(-1).signal.aborted, true);
  h.unmount();
});

test("a shared ledger burst invalidates totals once and pausing stops timers and profile reads", async () => {
  const h = hooks();
  const profiles = [];
  let callbacks,
    release = 0,
    changes = 0,
    timer = null;
  const load = modules(
    {
      react: h.react,
      "../../lib/ledgerEntryRealtime": {
        resolveDeletedLedgerEntryId: () => null,
        resolveChangedLedgerEntryRow: (event) => event.new,
        subscribeToLedgerEntryChanges(params) {
          callbacks = params;
          return () => release++;
        },
      },
      "../../lib/logAppError": {},
      "../../lib/ledgerEntryMetadata": { resolveLedgerEntryTargetMemberId: () => "other" },
      "../../lib/profiles": {
        fetchProfileDisplayName: (_, signal) =>
          new Promise((resolve) => profiles.push({ signal, resolve })),
      },
      "../../utils/ledgerMapper": {},
      "./bookEntryCache": {},
      "./ledgerEntryCache": {},
    },
    {
      setTimeout(fn) {
        assert.equal(timer, null);
        timer = fn;
        return fn;
      },
      clearTimeout() {
        timer = null;
      },
    },
  );
  const { useLedgerEntryRealtimeCache } = load(
    "src/hooks/ledgerScreenState/useLedgerEntryRealtimeCache.ts",
  );
  h.render(() =>
    useLedgerEntryRealtimeCache(
      "book",
      () => {},
      { current: null },
      () => changes++,
    ),
  );
  for (let i = 0; i < 20; i++) callbacks.onChange({ eventType: "DELETE" });
  const scheduled = timer;
  timer = null;
  scheduled();
  assert.equal(changes, 1);
  callbacks.onChange({ eventType: "INSERT", new: { id: "entry", user_id: "author" } });
  assert.equal(profiles.length, 1);
  callbacks.onPause();
  assert.equal(timer, null);
  assert.ok(profiles[0].signal.aborted);
  profiles[0].resolve("stale");
  await flush();
  assert.equal(profiles.length, 1);
  callbacks.onChange({ eventType: "DELETE" });
  assert.ok(timer);
  h.unmount();
  assert.equal(timer, null);
  assert.equal(release, 1);
  callbacks.onChange({ eventType: "DELETE" });
  assert.equal(timer, null);
});

test("a batch shares pending name reads only within the active subscription", async () => {
  const h = hooks();
  const reads = [];
  let subscription,
    applied = 0;
  const load = modules({
    react: h.react,
    "../../lib/ledgerEntryRealtime": {
      resolveChangedLedgerEntryRow: (event) => event.new,
      subscribeToLedgerEntryChanges(options) {
        subscription = options;
        return () => {};
      },
    },
    "../../lib/ledgerEntryMetadata": { resolveLedgerEntryTargetMemberId: () => "target" },
    "../../lib/profiles": {
      fetchProfileDisplayName: (id, signal) =>
        new Promise((resolve) => reads.push({ id, signal, resolve })),
    },
    "../../lib/logAppError": {},
    "../../utils/ledgerMapper": {},
    "./bookEntryCache": {},
    "./ledgerEntryCache": {},
  });
  const { useLedgerEntryRealtimeCache } = load(
    "src/hooks/ledgerScreenState/useLedgerEntryRealtimeCache.ts",
  );
  h.render(() =>
    useLedgerEntryRealtimeCache(
      "book",
      () => applied++,
      { current: null },
      () => {},
    ),
  );
  const insert = (id) =>
    subscription.onChange({ eventType: "INSERT", new: { id, user_id: "author" } });
  for (let i = 0; i < 5; i++) insert(String(i));
  assert.deepEqual(
    reads.map((read) => read.id),
    ["author"],
  );
  reads[0].resolve("Author");
  await flush();
  assert.deepEqual(
    reads.map((read) => read.id),
    ["author", "target"],
  );
  reads[1].resolve("Target");
  await flush();
  assert.equal(applied, 5);
  insert("before");
  subscription.onPause();
  insert("after");
  assert.ok(reads[2].signal.aborted);
  assert.ok(!reads[3].signal.aborted);
  reads[2].resolve("old");
  await flush();
  insert("also-after");
  assert.equal(reads.length, 4);
  h.unmount();
  assert.ok(reads[3].signal.aborted);
  reads[3].resolve("late");
  await flush();
  assert.equal(applied, 5);
});
