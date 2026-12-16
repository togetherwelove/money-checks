const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");
const { modules } = require("./annualReportHelpers.cjs");

function load(file, mocks = {}, globals = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(
    fs.readFileSync(path.join(__dirname, "..", file), "utf8"),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    },
  );
  vm.runInNewContext(outputText, {
    exports,
    Request,
    Response,
    console,
    ...globals,
    require: (name) => {
      if (name in mocks) return mocks[name];
      throw new Error(`Unexpected dependency: ${name}`);
    },
  });
  return exports;
}

test("entry subscription merges resume and reconnect and releases pending work", (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const topics = new Set();
  let stateChanged,
    statusChanged,
    rowChanged,
    changes = 0,
    pauses = 0,
    removedListener = 0,
    removedChannel = 0,
    refreshes = 0;
  const read = modules({
    "react-native": {
      AppState: {
        currentState: "active",
        addEventListener: (_, callback) => {
          stateChanged = callback;
          return { remove: () => removedListener++ };
        },
      },
    },
    "src/lib/supabase.ts": {
      supabase: {
        channel(topic) {
          assert.ok(!topics.has(topic), "reopening must not reuse a closing channel");
          topics.add(topic);
          return {
            on(_, filter, callback) {
              assert.equal(filter.filter, "book_id=eq.book");
              rowChanged = callback;
              return this;
            },
            subscribe(callback) {
              statusChanged = callback;
              return this;
            },
          };
        },
        removeChannel: () => removedChannel++,
      },
    },
  });
  const { realtimeRefreshDelayMs } = read("src/constants/ledgerQueries.ts").LedgerQueryConfig;
  const { subscribeToLedgerEntryChanges } = read("src/lib/ledgerEntryRealtime.ts");
  const dispose = subscribeToLedgerEntryChanges({
    bookId: "book",
    channelScope: "calendar",
    onChange: () => changes++,
    onPause: () => pauses++,
    onResync: () => refreshes++,
  });
  statusChanged("SUBSCRIBED");
  stateChanged("active");
  assert.equal(refreshes, 1);
  const oldStatus = statusChanged;
  const oldChange = rowChanged;
  stateChanged("inactive");
  assert.equal(removedChannel, 0);
  stateChanged("background");
  stateChanged("background");
  assert.equal(removedChannel, 1);
  assert.equal(pauses, 1);
  stateChanged("active");
  stateChanged("active");
  assert.equal(topics.size, 2);
  oldStatus("SUBSCRIBED");
  oldChange({});
  rowChanged({});
  assert.equal(changes, 1);
  statusChanged("CHANNEL_ERROR");
  statusChanged("SUBSCRIBED");
  t.mock.timers.tick(realtimeRefreshDelayMs);
  assert.equal(refreshes, 2);
  stateChanged("background");
  statusChanged("SUBSCRIBED");
  assert.equal(refreshes, 2);
  stateChanged("active");
  t.mock.timers.tick(realtimeRefreshDelayMs);
  assert.equal(refreshes, 3);
  stateChanged("background");
  stateChanged("active");
  t.mock.timers.tick(realtimeRefreshDelayMs);
  assert.equal(refreshes, 4);
  // A later reconnect can cover changes missed after the fallback read.
  statusChanged("SUBSCRIBED");
  assert.equal(refreshes, 5);
  stateChanged("background");
  stateChanged("active");
  stateChanged("background");
  t.mock.timers.tick(realtimeRefreshDelayMs);
  assert.equal(refreshes, 5);
  stateChanged("active");
  dispose();
  statusChanged("SUBSCRIBED");
  stateChanged("background");
  stateChanged("active");
  t.mock.timers.tick(realtimeRefreshDelayMs);
  assert.equal(refreshes, 5);
  assert.equal(removedListener, 1);
  assert.equal(removedChannel, topics.size);
});

test("threshold, widget and individual notification failures do not suppress other entries", async () => {
  const { sendEntrySaveNotifications } = load("src/lib/notifications/entrySaveNotifications.ts");
  const sent = [],
    errors = [];
  await sendEntrySaveNotifications({
    entries: ["first", "second"],
    notifyThreshold: async () => {
      throw new Error("threshold failed");
    },
    loadWidget: async () => {
      throw new Error("widget failed");
    },
    notifyMember: async (entry, widget) => {
      assert.equal(widget, undefined);
      sent.push(entry);
      if (entry === "first") throw new Error("first failed");
    },
    onError: (_, step) => errors.push(step),
  });
  assert.deepEqual(sent, ["first", "second"]);
  assert.deepEqual(errors, [
    "notify_expense_threshold",
    "load_notification_widget_summary",
    "notify_shared_entry",
  ]);
});

test("notification orchestration loads widget once and skips member work on edits", async () => {
  const { sendEntrySaveNotifications } = load("src/lib/notifications/entrySaveNotifications.ts");
  let widgets = 0,
    sends = 0,
    thresholds = 0;
  const widget = { monthKey: "2026-10" };
  const options = {
    entries: ["first", "second"],
    notifyThreshold: async () => {
      thresholds++;
    },
    loadWidget: async () => {
      widgets++;
      return widget;
    },
    notifyMember: async (_, received) => {
      assert.equal(received, widget);
      sends++;
    },
    onError: (error) => {
      throw error;
    },
  };
  await sendEntrySaveNotifications(options);
  await sendEntrySaveNotifications({ ...options, entries: [] });
  assert.deepEqual([widgets, sends, thresholds], [1, 2, 2]);
});

function mountNotifications(push) {
  const effects = [],
    states = [],
    listeners = [];
  let removed = 0;
  const { useLedgerNotifications } = load("src/hooks/useLedgerNotifications.ts", {
    react: {
      useState: (initial) => {
        const index = states.length;
        states.push(initial);
        return [
          initial,
          (value) => {
            states[index] = value;
          },
        ];
      },
      useEffect: (effect) => effects.push(effect),
      useCallback: (callback) => callback,
    },
    "react-native": {
      AppState: {
        addEventListener: (_, callback) => {
          listeners.push(callback);
          return { remove: () => removed++ };
        },
      },
    },
    "../lib/logAppError": { logAppError: () => {} },
    "../lib/notifications/pushNotificationDispatch": {},
    "../lib/notifications/pushNotifications": push,
    "../notifications/application/expenseThresholds": {},
    "../notifications/config/notificationCopy": {},
    "../notifications/config/pushNotificationCopy": {
      PushNotificationCopy: { registrationFailed: "registration failed" },
    },
    "../notifications/domain/notificationEventFactories": {},
    "../utils/ledgerEntries": {},
    "./useNotificationPreferences": { useNotificationPreferences: () => ({}) },
  });
  const hook = useLedgerNotifications("user");
  return { hook, effects, states, listeners, removed: () => removed };
}

test("failed permission request returns failure and preserves actual permission", async () => {
  for (const actualPermission of ["denied", "granted"]) {
    const instance = mountNotifications({
      requestPushNotificationPermission: async () => {
        throw new Error("registration failed");
      },
      readPushNotificationPermission: async () => actualPermission,
    });
    assert.equal(await instance.hook.requestNotifications(), false);
    assert.deepEqual(instance.states, [actualPermission, "registration failed"]);
  }
});

test("foreground retries failed token sync and rechecks changed OS permission", async () => {
  let permission = "denied",
    registrations = 0;
  const instance = mountNotifications({
    readPushNotificationPermission: async () => permission,
    syncPushRegistration: async () => {
      if (++registrations === 1) throw new Error("offline");
    },
  });
  const dispose = instance.effects[0]();
  await new Promise(setImmediate);
  assert.equal(registrations, 0);
  permission = "granted";
  instance.listeners[0]("active");
  await new Promise(setImmediate);
  assert.deepEqual(instance.states, ["granted", "registration failed"]);
  instance.listeners[0]("active");
  await new Promise(setImmediate);
  assert.equal(registrations, 2);
  assert.deepEqual(instance.states, ["granted", null]);
  dispose();
  assert.equal(instance.removed(), 1);
});

test("MCP entry push includes the actor and sends one summary to enabled recipients", async () => {
  const targets = [];
  const deliveries = [];
  let dispatches = 0;
  const i18n = "supabase/functions/_shared/i18n";
  const translate = load(`${i18n}/translate.ts`, {
    "./resources.ts": load(`${i18n}/resources.ts`),
    "./types.ts": load(`${i18n}/types.ts`),
  });
  const { deliverPush } = load(
    "supabase/functions/send-push-notifications/sendPushNotificationsHandler.ts",
    {
      "../_shared/i18n/translate.ts": translate,
      "./expoPushTickets.ts": load("supabase/functions/send-push-notifications/expoPushTickets.ts"),
    },
    {
      fetch: async (_url, { body }) => {
        const messages = JSON.parse(body);
        deliveries.push(messages);
        return Response.json({
          data: messages.map((_, index) => ({ status: "ok", id: `ticket-${index}` })),
        });
      },
    },
  );
  const rows = {
    ledger_book_members: ["sender", "muted", "recipient"].map((user_id) => ({
      user_id,
      role: "editor",
    })),
    notification_preferences: [
      { user_id: "muted", enabled_by_event: { other_member_created_entry: false } },
    ],
    push_device_tokens: ["sender", "recipient"].map((id) => ({
      expo_push_token: `ExpoPushToken[${id}]`,
    })),
  };
  const db = {
    from(table) {
      const query = {
        select: () => query,
        eq: () => query,
        in: (_, ids) => {
          if (table === "push_device_tokens") targets.push([...ids]);
          return query;
        },
        maybeSingle: async () => ({
          data: table === "ledger_book_members" ? { role: "editor" } : null,
        }),
        then: (resolve) => resolve({ data: rows[table] }),
      };
      return query;
    },
  };
  const send = (mcpIncomeCount, mcpEntryCount = 3) =>
    deliverPush(
      db,
      {
        route: "book-members",
        bookId: "book",
        event: {
          type: "other_member_created_entry",
          entryId: "entry",
          mcpEntryCount,
          mcpIncomeCount,
          bookName: "강황가계부",
        },
      },
      "sender",
      () => dispatches++,
    );
  const cases = [
    [0, "새 지출 내역 1건이 등록되었어요", 1],
    [0, "새 지출 내역 5건이 등록되었어요", 5],
    [0, "새 지출 내역 3건이 등록되었어요"],
    [3, "새 수입 내역 3건이 등록되었어요"],
    [1, "수입 1건과 지출 2건이 등록되었어요"],
    [undefined, "새 내역 3건이 등록되었어요"],
  ];
  for (const [incomes, body, count] of cases) {
    const response = await send(incomes, count);
    assert.equal(response.status, 200);
    assert.equal((await response.json()).sentCount, 2);
    assert.deepEqual(targets.splice(0), [["sender", "recipient"]]);
    assert.equal(deliveries.length, 1);
    assert.deepEqual(
      deliveries.pop().map(({ to, title, body }) => [to, title, body]),
      ["sender", "recipient"].map((id) => [`ExpoPushToken[${id}]`, "강황가계부", body]),
    );
  }
  assert.equal(dispatches, cases.length);
  rows.push_device_tokens = [];
  assert.equal((await (await send(0)).json()).sentCount, 0);
  assert.equal(dispatches, cases.length);
  assert.equal(deliveries.length, 0);
  targets.length = 0;
  rows.notification_preferences = null;
  await assert.rejects(() => send(1), /preferences/);
  assert.equal(targets.length, 0);
});

test("server allows consecutive distinct entries while limiting duplicate sends", async () => {
  const locks = new Set();
  const delivered = [];
  const { handleSendPushNotificationsRequest } = load(
    "supabase/functions/send-push-notifications/sendPushNotificationsHandler.ts",
    {
      "../_shared/i18n/translate.ts": { translate: (_, key) => key },
      "./expoPushTickets.ts": load("supabase/functions/send-push-notifications/expoPushTickets.ts"),
    },
    {
      fetch: async (_, options) => {
        delivered.push(...JSON.parse(options.body));
        return new Response(JSON.stringify({ data: [{ status: "ok", id: "ticket" }] }));
      },
    },
  );
  const client = {
    auth: { getUser: async () => ({ data: { user: { id: "sender" } }, error: null }) },
    rpc: async (_, { target_function_name }) => {
      const acquired = !locks.has(target_function_name);
      locks.add(target_function_name);
      return { data: acquired, error: null };
    },
    from: (table) => {
      const rows =
        table === "ledger_book_members"
          ? [{ user_id: "recipient", role: "editor" }]
          : table === "push_device_tokens"
            ? [{ expo_push_token: "ExpoPushToken[test]" }]
            : [];
      const query = {
        select: () => query,
        eq: () => query,
        in: () => query,
        maybeSingle: async () => ({
          data: table === "ledger_book_members" ? { role: "editor" } : null,
          error: null,
        }),
        then: (resolve) => resolve({ data: rows, error: null }),
      };
      return query;
    },
  };
  const send = (entryId, type = "other_member_created_entry", extra = {}) =>
    handleSendPushNotificationsRequest(
      new Request("https://test.invalid", {
        method: "POST",
        headers: { Authorization: "Bearer test" },
        body: JSON.stringify({
          route: "book-members",
          bookId: "book",
          event: { type, entryId, ...extra },
        }),
      }),
      {
        createAdminClient: () => client,
        serviceRoleKey: "test",
        supabaseUrl: "https://test.invalid",
      },
    );
  for (const counts of [{ mcpEntryCount: 5 }, { mcpIncomeCount: 2 }]) {
    assert.equal((await send("first", "other_member_created_entry", counts)).status, 400);
  }
  assert.equal(delivered.length, 0);
  assert.equal((await send("first")).status, 200);
  assert.equal((await send("second")).status, 200);
  assert.equal((await send("first")).status, 429);
  assert.deepEqual(
    delivered.map((message) => message.data.badgeEntryId),
    ["first", "second"],
  );
  assert.equal((await send("first", "member_joined_book")).status, 200);
  assert.equal((await send("second", "member_joined_book")).status, 429);
});
