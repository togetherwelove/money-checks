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
      fetchLedgerBreakdown: (book, signal) =>
        new Promise((resolve, reject) => reads.push({ book, signal, resolve, reject })),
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
  render(true);
  reads.at(-1).reject(Error("offline"));
  await flush();
  const failed = render(true);
  assert.equal(failed.chartLoadFailed, true);
  assert.equal(failed.hasChartSnapshot, false);
  assert.equal(failed.isLoadingChartEntries, false);
  failed.retryChart();
  render(true);
  reads.at(-1).resolve([{ id: "fresh" }]);
  await flush();
  const recovered = render(true);
  assert.equal(recovered.currentChartMonth.rows[0].id, "fresh");
  assert.equal(recovered.chartLoadFailed, false);
  invalidate();
  render(true);
  reads.at(-1).reject(Error("offline"));
  await flush();
  const stale = render(true);
  assert.equal(stale.chartLoadFailed, true);
  assert.equal(stale.hasChartSnapshot, true);
  assert.equal(stale.currentChartMonth.rows[0].id, "fresh");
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

test("an out-of-window installment never marks an unread month as complete or replaces unrelated expenses", () => {
  const { replaceVisibleWindowEntries } = modules()(
    "src/hooks/ledgerScreenState/ledgerEntryCache.ts",
  );
  const paid = { id: "old", date: "2027-02-01", amount: 100000 };
  const payments = ["2026-12", "2027-01", "2027-02"].map((month, i) => ({
    date: month + "-11",
    id: String(i),
    amount: 4000,
  }));
  const december = new Date(2026, 11, 1);
  const cache = { "2026-12": [] };
  const cold = replaceVisibleWindowEntries(cache, december, payments);
  assert.equal(cold["2027-02"], undefined);
  assert.equal(cold["2027-01"], undefined);
  assert.equal(cold["2026-12"].length, 1);
  const loaded = replaceVisibleWindowEntries({ ...cache, "2027-02": [paid] }, december, payments);
  assert.equal(
    loaded["2027-02"].reduce((sum, x) => sum + x.amount, 0),
    104000,
  );
  assert.equal(replaceVisibleWindowEntries(loaded, december, [])["2026-12"].length, 0);
});

test("late profile lookups cannot restore a deleted entry or supersede a later edit", async (t) => {
  const h = hooks();
  t.after(() => h.unmount());
  let callbacks, release;
  const load = modules({
    react: h.react,
    "../../lib/ledgerEntryRealtime": {
      resolveChangedLedgerEntryRow: (e) => e.new,
      resolveDeletedLedgerEntryId: (e) => e.old.id,
      subscribeToLedgerEntryChanges(params) {
        callbacks = params;
        return () => {};
      },
    },
    "../../lib/profiles": {
      fetchProfileDisplayName: async (id) =>
        id === "slow"
          ? new Promise((resolve) => {
              release = resolve;
            })
          : id,
    },
    "../../lib/logAppError": {},
  });
  const { useLedgerEntryRealtimeCache } = load(
    "src/hooks/ledgerScreenState/useLedgerEntryRealtimeCache.ts",
  );
  let cache = { book: { "2026-12": [{ id: "row", date: "2026-12-03", amount: 1000 }] } };
  h.render(() =>
    useLedgerEntryRealtimeCache(
      "book",
      (fn) => {
        cache = fn(cache);
      },
      { current: null },
      () => {},
    ),
  );
  const update = (amount, target) =>
    callbacks.onChange({
      eventType: "UPDATE",
      new: {
        id: "row",
        user_id: "me",
        occurred_on: "2026-12-03",
        target_member_id: target,
        amount,
        entry_type: "expense",
        metadata: {},
      },
    });
  update(3500, "slow");
  await flush();
  callbacks.onChange({ eventType: "DELETE", old: { id: "row" } });
  release("late");
  await flush();
  assert.equal(cache.book["2026-12"].length, 0);
  update(3500, "slow");
  await flush();
  update(4500, "me");
  await flush();
  release("late");
  await flush();
  assert.equal(cache.book["2026-12"][0].amount, 4500);
});

test("late base days include the prior month of the oldest trend without reading unrelated years", () => {
  const load = modules({ "../../components/monthCalendarPager/monthCalendarPagerUtils": {} });
  const { getChartTrendPreloadMonths } = load("src/hooks/ledgerScreenState/ledgerEntryCache.ts");
  const { getChartMonthDataFromCache } = load("src/hooks/ledgerScreenState/calendarMonthData.ts");
  const { CalendarSummaryModes } = load("src/constants/calendarSummary.ts");
  const { getMonthKey } = load("src/utils/calendar.ts");
  const january = new Date(2027, 0, 1);
  assert.equal(getMonthKey(getChartTrendPreloadMonths(january, 25)[0]), "2026-07");
  assert.equal(getMonthKey(getChartTrendPreloadMonths(january, 5)[0]), "2026-08");
  const item = (date, amount) => ({
    id: date,
    type: "expense",
    category: "식비",
    categoryId: "food",
    date,
    amount,
  });
  const cache = {
    get "2022-01"() {
      throw Error("unrelated history was read");
    },
    "2026-07": [item("2026-07-25", 80)],
    "2026-12": [item("2026-12-24", 20), item("2026-12-25", 40)],
    "2027-01": [item("2027-01-24", 30), item("2027-01-25", 100)],
  };
  const { monthlyInsights } = getChartMonthDataFromCache(cache, january, {
    calendarSummaryBaseDay: 25,
    calendarSummaryMode: CalendarSummaryModes.selectedMonth,
  });
  assert.equal(monthlyInsights.expenseComparison.currentAmount, 70);
  assert.equal(monthlyInsights.expenseComparison.previousAmount, 20);
  assert.equal(monthlyInsights.trendMonths.length, 6);
  assert.equal(monthlyInsights.trendMonths[0].expenseAmount, 80);
});
