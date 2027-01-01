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
    AbortSignal,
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

const pushDateModule = "supabase/functions/send-push-notifications/pushEntryDate.ts";

test("notification dates follow the Seoul day at midnight, not the server's UTC date", () => {
  const { pushEntryDateLabel: label } = load(pushDateModule);
  const before = new Date("2026-12-31T14:59:59.999Z");
  const after = new Date("2026-12-31T15:00:00Z");
  assert.equal(label("2026-12-31", undefined, before), "");
  assert.equal(label("2026-12-31", undefined, after), "2026년 12월 31일");
  assert.equal(label("2027-01-01", undefined, after), "");
  assert.equal(label("2027-01-03", undefined, after), "1월 3일");
  assert.equal(label("2026-12-31", "2027-01-01", after), "2026년 12월 31일~1월 1일");
  assert.equal(label("2028-02-29", undefined, after), "2028년 2월 29일");
  for (const invalid of [
    null,
    undefined,
    123,
    "",
    "2027-02-29",
    "2026-99-01",
    "2026-01-01T00:00:00Z",
  ])
    assert.equal(label(invalid, undefined, after), "");
});

function entryPushFixture() {
  const targets = [];
  const badgeTargets = [];
  const deliveries = [];
  const i18n = "supabase/functions/_shared/i18n";
  const translate = load(`${i18n}/translate.ts`, {
    "./resources.ts": load(`${i18n}/resources.ts`),
    "./types.ts": load(`${i18n}/types.ts`),
  });
  const { deliverPush } = load(
    "supabase/functions/send-push-notifications/sendPushNotificationsHandler.ts",
    {
      "../_shared/i18n/translate.ts": translate,
      "./pushBadgeCounts.ts": load("supabase/functions/send-push-notifications/pushBadgeCounts.ts"),
      "./pushEntryDate.ts": load(
        pushDateModule,
        {},
        {
          Date: class extends Date {
            constructor(value) {
              super(value ?? "2026-12-28T15:00:00Z");
            }
          },
        },
      ),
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
    push_device_tokens: ["sender", "recipient"].map((user_id) => ({
      user_id,
      platform: "ios",
      expo_push_token: `ExpoPushToken[${user_id}]`,
    })),
    push_notification_badge_counts: [
      { user_id: "recipient", unread_count: "3" },
      { user_id: "sender", unread_count: 0 },
    ],
  };
  const db = {
    from(table) {
      let users;
      const query = {
        select: () => query,
        eq: () => query,
        order: () => query,
        abortSignal: () => query,
        in: (_, ids) => {
          if (table === "push_device_tokens") targets.push([...ids]);
          if (table === "push_notification_badge_counts") badgeTargets.push([...ids]);
          users = ids;
          return query;
        },
        maybeSingle: async () => ({
          data: table === "ledger_book_members" ? { role: "editor" } : (rows[table] ?? null),
        }),
        then: (resolve, reject) => {
          const data = rows[table];
          if (data instanceof Error) return reject(data);
          if (data?.error) return resolve(data);
          return resolve({
            data:
              users && Array.isArray(data)
                ? data.filter((row) => users.includes(row.user_id))
                : data,
          });
        },
      };
      return query;
    },
  };
  return { db, deliverPush, deliveries, rows, targets, badgeTargets };
}

test("one lookup per push sends each iOS recipient their own total, including zero", async () => {
  const { db, deliverPush, deliveries, rows, badgeTargets } = entryPushFixture();
  rows.push_device_tokens.push(
    { user_id: "recipient", platform: "ios", expo_push_token: "ExpoPushToken[tablet]" },
    { user_id: "recipient", platform: "android", expo_push_token: "ExpoPushToken[android]" },
  );
  const send = () =>
    deliverPush(
      db,
      {
        route: "book-members",
        bookId: "book",
        event: { type: "other_member_created_entry", entryId: "entry", mcpEntryCount: 7 },
      },
      "sender",
    );
  await send();
  assert.deepEqual(badgeTargets, [["sender", "recipient"]]);
  assert.deepEqual(
    deliveries.pop().map((message) => message.badge),
    [0, 3, 3, undefined],
  );
  rows.push_notification_badge_counts[0].unread_count = 4;
  await send();
  assert.deepEqual(
    deliveries.pop().map((message) => message.badge),
    [0, 4, 4, undefined],
  );
});

test("join request uses the owner's total and a failed lookup does not suppress the push", async () => {
  const { db, deliverPush, deliveries, rows, badgeTargets } = entryPushFixture();
  rows.ledger_book_join_requests = { book_id: "book", id: "request" };
  rows.ledger_books = { id: "book", name: "공유", owner_id: "recipient" };
  const send = () => deliverPush(db, { route: "latest-join-request-owner" }, "sender");
  await send();
  assert.deepEqual(badgeTargets, [["recipient"]]);
  const [message] = deliveries.pop();
  assert.equal(message.badge, 3);
  assert.equal(message.data.badgeJoinRequestId, "request");
  for (const failed of [
    new Error("offline"),
    { error: new Error("lookup failed") },
    [],
    ...[-1, 0.1, null, "", "NaN"].map((unread_count) => [{ user_id: "recipient", unread_count }]),
  ]) {
    rows.push_notification_badge_counts = failed;
    assert.equal((await send()).status, 200);
    assert.equal("badge" in deliveries.pop()[0], false);
  }
});

test("entry pushes use the saved calendar date, preserve badge routing and keep today concise", async () => {
  const { db, deliverPush, deliveries, rows, badgeTargets } = entryPushFixture();
  for (const [date, title] of [
    ["2026-12-29", "지출 · 식비"],
    ["2026-12-28", "12월 28일 · 지출 · 식비"],
    ["2027-01-04", "2027년 1월 4일 · 지출 · 식비"],
  ]) {
    rows.ledger_entries = {
      occurred_on: date,
      amount: "12000.00",
      entry_type: "expense",
      category: "식비",
      content: "점심",
    };
    await deliverPush(
      db,
      {
        route: "book-members",
        bookId: "book",
        excludeUserIds: ["sender"],
        event: {
          type: "other_member_created_entry",
          actorName: "가람",
          entryId: "entry",
          date: "2020-01-01",
        },
      },
      "sender",
    );
    const [message] = deliveries.pop();
    assert.equal(message.badge, 3);
    assert.equal(message.title, title);
    assert.equal(message.body, "가람 · 12,000원 · 점심");
    assert.equal(message.data.badgeEntryDate, date);
    assert.equal(message.data.badgeEntryId, "entry");
  }
  await deliverPush(
    db,
    {
      route: "direct-targets",
      targetUserIds: ["sender"],
      event: {
        type: "expense_limit_exceeded",
        period: "day",
        totalAmount: 12000,
        date: "2026-12-27",
      },
    },
    "sender",
  );
  const [limit] = deliveries.pop();
  assert.equal(limit.title, "12월 27일 기준 · 지출 기준 초과");
  assert.equal("badge" in limit, false);
  assert.equal(badgeTargets.length, 3);
});

test("MCP entry push includes the actor and sends one summary to enabled recipients", async () => {
  const { db, deliverPush, deliveries, rows, targets } = entryPushFixture();
  let dispatches = 0;
  const send = (mcpIncomeCount, mcpEntryCount = 3, mcpEntryDates) =>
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
          mcpEntryDates,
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
  await send(0, 1, ["2026-12-29", "2026-12-29"]);
  assert.equal(deliveries.pop()[0].title, "강황가계부");
  await send(1, 2, ["2026-12-28", "2026-12-30"]);
  const mixed = deliveries.pop()[0];
  assert.equal(mixed.title, "12월 28일~12월 30일 · 강황가계부");
  assert.equal(mixed.body, "수입 1건과 지출 1건이 등록되었어요");
  const beforeEmpty = dispatches;
  rows.push_device_tokens = [];
  assert.equal((await (await send(0)).json()).sentCount, 0);
  assert.equal(dispatches, beforeEmpty);
  assert.equal(deliveries.length, 0);
  targets.length = 0;
  rows.notification_preferences = null;
  await assert.rejects(() => send(1), /preferences/);
  assert.equal(targets.length, 0);
});

test("the MCP gateway uses only the claimed transaction dates and finishes the ticket", async () => {
  const { db, deliverPush, deliveries } = entryPushFixture();
  const ticket = "00000000-0000-4000-8000-000000000001";
  const calls = [];
  db.rpc = async (name, args) => {
    calls.push([name, args.ticket, args.outcome]);
    return {
      data: {
        entry_id: "entry",
        book_id: "book",
        actor_id: "sender",
        book_name: "가계부",
        entry_count: 1,
        income_count: 1,
        entry_dates: ["2026-12-27", "2026-12-27"],
      },
    };
  };
  let handle;
  load(
    "supabase/functions/mcp-entry-push/index.ts",
    {
      "https://esm.sh/@supabase/supabase-js@2": { createClient: () => db },
      "../_shared/supabaseAdminKey.ts": { resolveSupabaseAdminKey: () => "test" },
      "../send-push-notifications/sendPushNotificationsHandler.ts": { deliverPush },
    },
    { Deno: { env: { get: () => "test" }, serve: (handler) => (handle = handler) } },
  );
  const response = await handle(
    new Request("https://test.invalid", {
      method: "POST",
      headers: { "x-mcp-dispatch": ticket },
      body: JSON.stringify({ date: "2026-12-29" }),
    }),
  );
  assert.equal(response.status, 200);
  assert.deepEqual(calls, [
    ["claim_mcp_push", ticket, undefined],
    ["finish_mcp_push", ticket, "sent"],
  ]);
  const message = deliveries.pop()[0];
  assert.equal(message.title, "12월 27일 · 가계부");
  assert.equal(message.body, "새 수입 내역 1건이 등록되었어요");
});

test("server allows consecutive distinct entries while limiting duplicate sends", async () => {
  const locks = new Set();
  const delivered = [];
  const { handleSendPushNotificationsRequest } = load(
    "supabase/functions/send-push-notifications/sendPushNotificationsHandler.ts",
    {
      "../_shared/i18n/translate.ts": { translate: (_, key) => key },
      "./pushBadgeCounts.ts": load("supabase/functions/send-push-notifications/pushBadgeCounts.ts"),
      "./pushEntryDate.ts": load(pushDateModule),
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
  for (const counts of [
    { mcpEntryCount: 5 },
    { mcpIncomeCount: 2 },
    { mcpEntryDates: ["2026-12-28", "2026-12-30"] },
  ]) {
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
