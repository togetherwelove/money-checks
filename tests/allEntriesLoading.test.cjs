const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

function setup() {
  const h = hooks(),
    requests = [];
  let unsubscribed = 0;
  let subscription;
  const summaryRequests = [];
  const load = modules({
    react: {
      ...h.react,
      useCallback(callback, deps) {
        const memo = h.react.useRef();
        if (!memo.current || deps.some((dep, index) => dep !== memo.current.deps[index]))
          memo.current = { deps, callback };
        return memo.current.callback;
      },
    },
    "src/lib/supabase.ts": {
      supabase: {
        rpc: (_, params) => ({
          abortSignal(signal) {
            summaryRequests.push({ signal, searchQuery: params.p_search });
            return { returns: async () => ({ data: [] }) };
          },
        }),
      },
    },
    "src/lib/ledgerEntries.ts": {
      fetchLedgerEntriesPage: (bookId, query) =>
        new Promise((resolve, reject) => {
          requests.push({ bookId, query, resolve, reject });
        }),
    },
    "src/lib/ledgerEntryRealtime.ts": {
      subscribeToLedgerEntryChanges: (params) => {
        subscription = params;
        return () => unsubscribed++;
      },
    },
    "src/lib/logAppError.ts": { logAppError() {} },
  });
  const { useAllLedgerEntries } = load("src/hooks/useAllLedgerEntries.ts");
  const { LedgerQueryConfig } = load("src/constants/ledgerQueries.ts");
  const params = {
    activeBookId: "first",
    selectedCategoryIds: [],
    searchQuery: "",
    trackBlockingTask: () => {
      throw Error("Page reads must not block navigation");
    },
  };
  return {
    params,
    summaryRequests,
    pause: () => subscription.onPause(),
    resync: async () => {
      subscription.onResync();
      await new Promise((resolve) => setTimeout(resolve, LedgerQueryConfig.realtimeRefreshDelayMs));
    },
    requests,
    render: () => h.render(() => useAllLedgerEntries(params)),
    unmount: h.unmount,
    unsubscribed: () => unsubscribed,
  };
}

test("initial list loading stays local and exposes results without a global blocking task", async () => {
  const ui = setup();
  let state = ui.render();
  assert.equal(state.isRefreshing, true);
  assert.equal(state.entries.length, 0);
  ui.requests[0].resolve({ entries: [{ id: "entry" }], hasMore: false, nextCursor: null });
  await new Promise(setImmediate);
  state = ui.render();
  assert.equal(state.isRefreshing, false);
  assert.equal(state.entries[0].id, "entry");
  ui.unmount();
  assert.equal(ui.unsubscribed(), 1);
});

test("each search starts one totals query and explicit refresh still reloads totals", async () => {
  const ui = setup();
  ui.params.searchQuery = "점심";
  ui.render();
  assert.equal(ui.summaryRequests.length, 1);
  ui.params.searchQuery = "저녁";
  const page = ui.render();
  assert.equal(ui.summaryRequests.length, 2);
  assert.equal(ui.summaryRequests[0].signal.aborted, true);
  const refresh = page.refreshEntries();
  ui.render();
  assert.equal(ui.summaryRequests.length, 3);
  assert.equal(ui.summaryRequests[2].searchQuery, "저녁");
  ui.requests.at(-1).resolve({ entries: [], hasMore: false, nextCursor: null });
  await refresh;
  ui.unmount();
});

test("backgrounding cancels a scheduled list refresh without affecting the next resync", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ui = setup();
  ui.params.searchQuery = "점심";
  ui.render();
  const beforePause = ui.resync();
  ui.pause();
  t.mock.timers.runAll();
  await beforePause;
  ui.render();
  assert.equal(ui.requests.length, 1);
  assert.equal(ui.summaryRequests.length, 1);
  const resumed = ui.resync();
  t.mock.timers.runAll();
  await resumed;
  ui.render();
  assert.equal(ui.requests.length, 2);
  assert.equal(ui.summaryRequests.length, 2);
  ui.unmount();
});

test("filter changes keep one channel per book and resync only the latest query", async () => {
  const ui = setup();
  ui.render();
  const previous = ui.resync();
  for (const value of ["점", "점심", "점심 식사"]) {
    ui.params.searchQuery = value;
    ui.render();
  }
  await previous;
  assert.equal(ui.unsubscribed(), 0);
  assert.equal(ui.requests.length, 4);
  await ui.resync();
  ui.render();
  assert.equal(ui.requests.length, 5);
  assert.equal(ui.requests.at(-1).query.searchQuery, "점심 식사");
  assert.equal(ui.summaryRequests.at(-1).searchQuery, "점심 식사");
  ui.params.activeBookId = "second";
  ui.render();
  assert.equal(ui.unsubscribed(), 1);
  ui.unmount();
  assert.equal(ui.unsubscribed(), 2);
});

test("member-only filtering paginates and changing members cancels old totals and late rows", async () => {
  const ui = setup();
  ui.params.memberKeys = ["id:first"];
  ui.render();
  assert.equal(ui.summaryRequests.length, 1);
  assert.equal(ui.requests[0].query.memberKeys, ui.params.memberKeys);
  const cursor = { id: "first", createdAt: "2026-12-13" };
  ui.requests[0].resolve({ entries: [{ id: "first" }], hasMore: true, nextCursor: cursor });
  await new Promise(setImmediate);
  const pending = ui.render().loadMoreEntries();
  assert.equal(ui.requests[1].query.memberKeys, ui.params.memberKeys);
  ui.params.memberKeys = ["id:second"];
  assert.equal(ui.render().entries.length, 0);
  assert.equal(ui.summaryRequests.length, 2);
  assert.equal(ui.summaryRequests[0].signal.aborted, true);
  assert.equal(ui.requests[2].query.memberKeys, ui.params.memberKeys);
  ui.requests[2].resolve({ entries: [{ id: "second" }], hasMore: false, nextCursor: null });
  ui.requests[1].resolve({ entries: [{ id: "late" }], hasMore: false, nextCursor: null });
  await pending;
  assert.deepEqual(
    Array.from(ui.render().entries, (entry) => entry.id),
    ["second"],
  );
  ui.unmount();
});

test("repeated end-of-list events cannot append the same page twice", async () => {
  const ui = setup();
  ui.render();
  const cursor = { id: "first", createdAt: "2026-12-13" };
  ui.requests[0].resolve({ entries: [{ id: "first" }], hasMore: true, nextCursor: cursor });
  await new Promise(setImmediate);
  const page = ui.render();
  const pending = page.loadMoreEntries();
  void page.loadMoreEntries();
  assert.equal(ui.requests.length, 2);
  assert.equal(ui.requests[1].query.cursor, cursor);
  ui.requests[1].resolve({ entries: [{ id: "second" }], hasMore: false, nextCursor: null });
  await pending;
  assert.deepEqual(
    Array.from(ui.render().entries, (entry) => entry.id),
    ["first", "second"],
  );
  ui.unmount();
});

test("a failed next page retries its cursor once and keeps already loaded rows", async () => {
  const ui = setup();
  ui.render();
  const cursor = { id: "first", createdAt: "2026-12-13" };
  ui.requests[0].resolve({ entries: [{ id: "first" }], hasMore: true, nextCursor: cursor });
  await new Promise(setImmediate);
  const pending = ui.render().loadMoreEntries();
  ui.requests[1].reject(new Error("offline"));
  await pending;
  const failed = ui.render();
  assert.equal(failed.isLoadMoreError, true);
  assert.ok(failed.errorMessage);
  assert.equal(failed.entries[0].id, "first");
  const retry = failed.loadMoreEntries();
  void failed.loadMoreEntries();
  assert.equal(ui.requests.length, 3);
  assert.equal(ui.requests[2].query.cursor, cursor);
  assert.equal(ui.render().errorMessage, null);
  ui.requests[2].resolve({ entries: [{ id: "second" }], hasMore: false, nextCursor: null });
  await retry;
  const loaded = ui.render();
  assert.equal(loaded.isLoadMoreError, false);
  assert.deepEqual(
    Array.from(loaded.entries, (entry) => entry.id),
    ["first", "second"],
  );
  ui.unmount();
});

test("resync refreshes the loaded range and paginates from the fresh cursor until filters change", async () => {
  const ui = setup();
  ui.render();
  const size = ui.requests[0].query.limit;
  const rows = Array.from({ length: size * 2 }, (_, id) => ({ id: String(id) }));
  ui.requests[0].resolve({
    entries: rows.slice(0, size),
    hasMore: true,
    nextCursor: { id: rows[size - 1].id },
  });
  await new Promise(setImmediate);
  const more = ui.render().loadMoreEntries();
  ui.requests[1].resolve({ entries: rows.slice(size), hasMore: true, nextCursor: { id: "old" } });
  await more;
  ui.render();
  await ui.resync();
  const request = ui.requests[2];
  assert.equal(request.query.limit, rows.length);
  assert.equal(ui.render().entries.length, rows.length);
  const fresh = [{ id: "new" }, ...rows.slice(1)];
  const nextCursor = { id: fresh.at(-1).id };
  request.resolve({ entries: fresh, hasMore: true, nextCursor });
  await new Promise(setImmediate);
  const refreshed = ui.render();
  assert.equal(refreshed.entries[0].id, "new");
  assert.equal(refreshed.entries.at(-1), rows.at(-1));
  const next = refreshed.loadMoreEntries();
  assert.equal(ui.requests[3].query.cursor, nextCursor);
  assert.equal(ui.requests[3].query.limit, size);
  ui.params.searchQuery = "점심";
  assert.equal(ui.render().entries.length, 0);
  assert.equal(ui.requests[4].query.limit, size);
  assert.equal(ui.requests[3].query.signal.aborted, true);
  ui.requests[3].resolve({ entries: rows, hasMore: false, nextCursor: null });
  await next;
  assert.equal(ui.render().entries.length, 0);
  ui.unmount();
});

test("changing books drops visible stale data and ignores older pending responses", async () => {
  const ui = setup();
  ui.render();
  ui.params.activeBookId = "second";
  let state = ui.render();
  assert.equal(state.entries.length, 0);
  assert.equal(state.isRefreshing, true);
  ui.requests[0].resolve({ entries: [{ id: "old" }], hasMore: false, nextCursor: null });
  await new Promise(setImmediate);
  assert.equal(ui.render().entries.length, 0);
  ui.requests[1].resolve({ entries: [{ id: "new" }], hasMore: false, nextCursor: null });
  await new Promise(setImmediate);
  state = ui.render();
  assert.equal(state.entries[0].id, "new");
  assert.equal(state.isRefreshing, false);
  ui.unmount();
});
