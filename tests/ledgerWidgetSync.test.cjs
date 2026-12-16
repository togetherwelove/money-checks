const assert = require("node:assert/strict");
const test = require("node:test");
const { inspect } = require("node:util");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const flush = () => new Promise(setImmediate);
const entry = {
  id: "private-row",
  date: "2026-05-07",
  amount: 739241,
  content: "비공개내역",
  type: "expense",
};
const failure = () => Error("private-book " + JSON.stringify(entry));

function setup(t, { supported = true, failUpdate = false } = {}) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const h = hooks();
  const tasks = [],
    errors = [],
    reads = [],
    updates = [],
    listeners = new Set(),
    store = new Map();
  const registration = Promise.withResolvers();
  let today = entry.date;
  let registered = 0;
  const widget = {
    updateSummary: async (summary) => {
      if (failUpdate) throw failure();
      updates.push(summary);
    },
    clearSummary: async () => updates.push(null),
  };
  const load = modules(
    {
      react: h.react,
      "react-native": { NativeModules: supported ? { MoneyChecksWidget: widget } : {} },
      "expo-task-manager": {
        isTaskDefined: () => false,
        defineTask: (_, run) => tasks.push(run),
      },
      "expo-notifications": {
        registerTaskAsync: () => {
          registered++;
          return registration.promise;
        },
        addNotificationReceivedListener(callback) {
          listeners.add(callback);
          return { remove: () => listeners.delete(callback) };
        },
      },
      "src/utils/calendar.ts": {
        toIsoDate: () => today,
        formatCurrency: String,
        formatEntryMetaDate: String,
      },
      "src/lib/appStorage.native.ts": {
        appStorage: {
          setItem: (key, value) => store.set(key, value),
          getItem: (key) => store.get(key),
          removeItem: (key) => store.delete(key),
        },
      },
      "src/lib/logAppError.ts": { logAppError: (...args) => errors.push(args) },
      "src/lib/supabase.ts": {
        supabase: {
          rpc(name, args) {
            assert.equal(name, "get_ledger_widget_summary");
            const deferred = Promise.withResolvers();
            const read = {
              book: args.p_book_id,
              today: args.p_today,
              reject: deferred.reject,
              resolve: (data) => deferred.resolve({ data, error: null }),
            };
            reads.push(read);
            return {
              abortSignal(signal) {
                read.signal = signal;
                return this;
              },
              maybeSingle: () => deferred.promise,
            };
          },
        },
      },
    },
    {},
    "native",
  );
  const { useLedgerWidgetSync } = load("src/hooks/useLedgerWidgetSync.ts");
  const { LedgerQueryConfig } = load("src/constants/ledgerQueries.ts");
  const { buildLedgerWidgetPushPayload } = load("src/lib/widgetPushPayload.ts");
  function notification(book) {
    const data = buildLedgerWidgetPushPayload(book, "2026-05", {
      monthExpenseAmount: entry.amount,
      monthExpenseLabel: String(entry.amount),
      monthIncomeAmount: 0,
      monthIncomeLabel: "0",
      todayExpenseLabel: "",
      todayIncomeLabel: "",
      recentEntries: [{ title: entry.content }],
    });
    return { request: { content: { data } } };
  }
  return {
    startRead: () => t.mock.timers.tick(LedgerQueryConfig.widgetRefreshDelayMs),
    errors,
    listeners,
    reads,
    updates,
    tasks,
    notification,
    registration,
    store,
    registered: () => registered,
    setToday: (value) => {
      today = value;
    },
    render: (book = "private-book", entries = [entry]) =>
      h.render(() => useLedgerWidgetSync(book, entries)),
    unmount: h.unmount,
  };
}

test("widget sync errors never expose book identifiers, transaction text, amounts or raw SDK errors", async (t) => {
  const ui = setup(t, { failUpdate: true });
  ui.render();
  ui.startRead();
  ui.reads[0].reject(failure());
  ui.registration.reject(failure());
  await flush();
  ui.render();
  ui.startRead();
  ui.reads[1].resolve({ recentEntries: [entry] });
  await flush();
  for (const receive of ui.listeners) receive(ui.notification("private-book"));
  await ui.tasks[0]({ data: { notification: ui.notification("private-book") } });
  await flush();
  assert.deepEqual(ui.errors.map(([, context]) => context.step).sort(), [
    "background_notification_task",
    "foreground_notification_listener",
    "register_ledger_widget_notification_sync",
    "sync_widget_summary",
    "sync_widget_summary",
  ]);
  assert.doesNotMatch(inspect(ui.errors, { depth: null }), /private|비공개내역|739241|2026-05/);
  ui.unmount();
});

test("only changed widget entries resync, stale results and mismatched push data are dropped", async (t) => {
  const ui = setup(t);
  ui.render();
  ui.startRead();
  ui.render("private-book", [{ ...entry, note: "not displayed" }]);
  ui.startRead();
  assert.equal(ui.reads.length, 1);
  ui.render("private-book", [{ ...entry, content: "new" }]);
  ui.startRead();
  ui.render("private-book", [{ ...entry, amount: 90 }]);
  ui.startRead();
  ui.render("other");
  ui.startRead();
  assert.equal(ui.reads.length, 4);
  assert.ok(ui.reads.slice(0, -1).every((read) => read.signal.aborted));
  for (const [index, read] of ui.reads.entries()) read.resolve({ month_income_amount: index });
  await flush();
  assert.equal(ui.updates.length, 1);
  assert.equal(ui.updates[0].monthIncomeAmount, 3);
  for (const receive of ui.listeners) receive(ui.notification("private-book"));
  assert.equal(ui.updates.length, 1);
  for (const receive of ui.listeners) receive(ui.notification("other"));
  assert.equal(ui.updates.length, 2);
  ui.render(null);
  assert.equal(ui.store.size, 0);
  assert.equal(ui.updates.at(-1), null);
  ui.unmount();
});

test("other months never trigger extra widget reads and a new day refreshes unchanged entries", (t) => {
  const ui = setup(t);
  const rows = [entry];
  ui.render("private-book", rows);
  ui.startRead();
  for (let month = 1; month <= 12; month++) {
    const date = `2025-${String(month).padStart(2, "0")}-01`;
    ui.render("private-book", [{ ...entry, date, id: date }, entry]);
  }
  ui.render("private-book", rows);
  ui.startRead();
  assert.equal(ui.reads.length, 1);
  assert.equal(ui.reads[0].signal.aborted, false);
  ui.setToday("2026-05-08");
  ui.render("private-book", rows);
  ui.startRead();
  assert.equal(ui.reads.length, 2);
  assert.equal(ui.reads[0].signal.aborted, true);
  assert.equal(ui.reads[1].today, "2026-05-08");
  ui.render(null);
  assert.equal(ui.reads[1].signal.aborted, true);
  ui.unmount();
});

test("unmount before registration or fetch finishes never leaves a listener or writes stale data", async (t) => {
  const ui = setup(t);
  ui.render();
  ui.startRead();
  assert.equal(ui.registered(), 1);
  assert.equal(ui.listeners.size, 1);
  ui.unmount();
  assert.equal(ui.reads[0].signal.aborted, true);
  ui.registration.resolve();
  ui.reads[0].resolve({ recentEntries: [entry] });
  await flush();
  assert.equal(ui.listeners.size, 0);
  assert.equal(ui.updates.length, 0);
});

test("devices without a native widget do not fetch summaries or register widget tasks", (t) => {
  const ui = setup(t, { supported: false });
  ui.render();
  ui.startRead();
  assert.equal(ui.registered(), 0);
  assert.equal(ui.listeners.size, 0);
  assert.equal(ui.reads.length, 0);
  assert.equal(ui.tasks.length, 0);
  assert.equal(ui.store.size, 0);
  ui.unmount();
});

test("widget startup and entry bursts share one read, superseded timers do not run", async (t) => {
  const ui = setup(t);
  ui.render("private-book", []);
  for (let index = 0; index < 10; index++) {
    ui.render("private-book", [{ ...entry, amount: index }]);
  }
  assert.equal(ui.reads.length, 0);
  ui.startRead();
  assert.equal(ui.reads.length, 1);
  ui.reads[0].resolve({ month_expense_amount: 9 });
  await flush();
  ui.render("private-book", [{ ...entry, amount: 9 }]);
  ui.startRead();
  assert.equal(ui.reads.length, 1);
  assert.equal(ui.updates[0].monthExpenseAmount, 9);
  ui.render("private-book", [entry]);
  ui.render("other");
  for (const receive of ui.listeners) receive(ui.notification("other"));
  assert.equal(ui.updates.length, 2);
  ui.startRead();
  assert.equal(ui.reads.length, 2);
  assert.equal(ui.reads[1].book, "other");
  ui.render("pending");
  ui.render(null);
  ui.startRead();
  assert.equal(ui.updates.at(-1), null);
  assert.equal(ui.store.size, 0);
  ui.render("pending");
  ui.unmount();
  ui.startRead();
  assert.equal(ui.reads.length, 2);
});
