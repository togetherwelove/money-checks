const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const load = (file, overrides) => modules(overrides)(file);

test("push read target uses payload book and entry and rejects other notifications", () => {
  const { resolveEntryNotificationReadTarget: resolve } = load(
    "src/lib/notifications/entryNotificationReads.ts",
    {
      "../supabase": {},
    },
  );
  const data = { badgeKind: "ledger-entry", badgeBookId: "other-book", badgeEntryId: "entry" };
  assert.equal(
    JSON.stringify(resolve(data)),
    JSON.stringify({ bookId: "other-book", entryId: "entry" }),
  );
  for (const invalid of [
    undefined,
    {},
    { ...data, badgeKind: "join-request" },
    { ...data, badgeEntryId: "" },
    { ...data, badgeBookId: null },
  ]) {
    assert.equal(resolve(invalid), null);
  }
});

test("dismissing selected entries preserves other entries, books, and join requests", async () => {
  const dismissed = [];
  const notification = (identifier, badgeBookId, badgeEntryId, badgeKind = "ledger-entry") => ({
    request: { identifier, content: { data: { badgeBookId, badgeEntryId, badgeKind } } },
  });
  const { dismissPresentedNotificationBadges: dismiss } = load(
    "src/lib/notifications/notificationBadges.ts",
    {
      "expo-notifications": {
        getPresentedNotificationsAsync: async () => [
          notification("seen", "book", "entry"),
          notification("unseen", "book", "other"),
          notification("other-book", "other-book", "entry"),
          notification("join", "book", "entry", "join-request"),
        ],
        dismissNotificationAsync: async (id) => dismissed.push(id),
      },
      "../appStorage": {},
      "../supabase": {},
    },
  );
  await dismiss("book", "ledger-entries", ["entry"]);
  assert.deepEqual(dismissed, ["seen"]);
  dismissed.length = 0;
  await dismiss("book", "ledger-entries");
  assert.deepEqual(dismissed, ["seen", "unseen"]);
});

function mount({
  screen = "calendar",
  appState = "active",
  state = {},
  fails = false,
  ready = true,
} = {}) {
  const h = hooks();
  const calls = [],
    listeners = new Set();
  const app = {
    currentState: appState,
    addEventListener: (_, callback) => {
      listeners.add(callback);
      return { remove: () => listeners.delete(callback) };
    },
  };
  const loadModule = modules({
    react: { ...h.react, useLayoutEffect: h.react.useEffect },
    "react-native": { AppState: app },
    "../lib/logAppError": { logAppError: () => calls.push("error") },
    "../lib/notifications/entryNotificationReads": {
      markEntryNotificationsRead: async (book, ids) => {
        calls.push([book, ...ids]);
        if (fails) throw new Error("offline");
      },
    },
    "../lib/notifications/notificationBadges": {
      dismissPresentedNotificationBadges: async (book, scope, ids) =>
        calls.push(["dismiss", book, scope, ...ids]),
    },
  });
  const { useEntryNotificationReads, useLedgerNotificationScreen } = loadModule(
    "src/hooks/useEntryNotificationReads.ts",
  );
  const { useSheetTransition } = loadModule("src/hooks/useSheetTransition.ts");
  const ledger = {
    activeBook: { id: "book" },
    selectedDate: "2026-10-03",
    isLoadingSelectedDateEntries: false,
    errorMessage: null,
    selectedEntries: [
      { id: "seen", date: "2026-10-03" },
      { id: "other", date: "2026-10-02" },
    ],
    ...state,
  };
  const refresh = async () => calls.push("refresh");
  const ui = {
    calls,
    listeners,
    ledger,
    ready,
    screen,
    unmount: h.unmount,
    render: () =>
      h.render(() => {
        ui.composer = useSheetTransition();
        ui.management = useSheetTransition();
        const visible = useLedgerNotificationScreen(
          ui.ready,
          ui.screen,
          ui.composer,
          ui.management,
        );
        ui.read = useEntryNotificationReads(visible === "calendar", ledger, refresh);
        return visible;
      }),
    changeState: (next) => {
      app.currentState = next;
      for (const listener of listeners) listener(next);
      return ui.render();
    },
  };
  ui.render();
  return ui;
}

test("calendar reads only displayed date after loading and releases listener", async () => {
  const instance = mount();
  await new Promise(setImmediate);
  assert.deepEqual(instance.calls, [
    ["book", "seen"],
    "refresh",
    ["dismiss", "book", "ledger-entries", "seen"],
  ]);
  instance.unmount();
  assert.equal(instance.listeners.size, 0);
});

test("foreground and data updates cannot read behind open or closing sheets", async () => {
  for (const kind of ["composer", "management"]) {
    const ui = mount({ ready: false });
    ui[kind].setOpen(true);
    ui.ready = true;
    assert.equal(ui.render(), kind === "management" ? "share" : null);
    assert.equal(ui.changeState("background"), null);
    ui.ledger.selectedEntries = [{ id: "arrived", date: ui.ledger.selectedDate }];
    ui.changeState("active");
    ui[kind].setOpen(false);
    assert.equal(ui.render(), null);
    ui.changeState("background");
    assert.equal(ui.changeState("active"), null);
    assert.deepEqual(ui.calls, []);
    ui[kind].onDismiss();
    assert.equal(ui.render(), "calendar");
    await new Promise(setImmediate);
    assert.deepEqual(ui.calls[0], ["book", "arrived"]);
    ui.unmount();
  }
});

test("reopening the composer during dismissal keeps the all-entries view hidden", () => {
  const ui = mount({ screen: "all-entries" });
  ui.composer.setOpen(true);
  assert.equal(ui.render(), null);
  ui.composer.setOpen(false);
  assert.equal(ui.render(), null);
  ui.composer.setOpen(true);
  ui.composer.onDismiss();
  assert.equal(ui.render(), null);
  ui.composer.setOpen(false);
  ui.render();
  ui.composer.onDismiss();
  assert.equal(ui.render(), "all-entries");
  ui.unmount();
});

test("hidden, loading, failed, empty and background lists do not mark entries read", async () => {
  for (const options of [
    { screen: "charts" },
    { appState: "background" },
    { state: { isLoadingSelectedDateEntries: true } },
    { state: { errorMessage: "failed" } },
    { state: { selectedEntries: [] } },
    { state: { activeBook: null } },
  ]) {
    const instance = mount(options);
    await new Promise(setImmediate);
    assert.deepEqual(instance.calls, []);
    instance.unmount();
  }
});

test("push reads work independently of current screen and deduplicate in-flight requests", async () => {
  const instance = mount({ screen: "charts" });
  await Promise.all([
    instance.read("push-book", ["push-entry"]),
    instance.read("push-book", ["push-entry"]),
  ]);
  assert.deepEqual(instance.calls, [
    ["push-book", "push-entry"],
    "refresh",
    ["dismiss", "push-book", "ledger-entries", "push-entry"],
  ]);
  instance.unmount();
});

test("failed persistence keeps notifications and permits retry", async () => {
  const instance = mount({ fails: true, ready: false });
  await instance.read("book", ["seen"]);
  await instance.read("book", ["seen"]);
  assert.deepEqual(instance.calls, [["book", "seen"], "error", ["book", "seen"], "error"]);
  instance.unmount();
});
