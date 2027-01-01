const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

function setup(values = new Map()) {
  const h = hooks();
  const listeners = new Set();
  const idle = new Set();
  const alerts = [];
  const errors = [];
  const state = {
    currentState: "active",
    addEventListener(event, callback) {
      assert.equal(event, "change");
      listeners.add(callback);
      return { remove: () => listeners.delete(callback) };
    },
  };
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const load = modules({
    react: h.react,
    "react-native": {
      AppState: state,
      Alert: {
        alert: (title, message, buttons, config) =>
          alerts.push({ title, message, buttons, config }),
      },
    },
    "src/lib/appStorage.ts": { appStorage: storage },
    "src/lib/logAppError.ts": { logAppError: (_, __, context) => errors.push(context.step) },
    "src/lib/idleScheduler.ts": {
      scheduleIdleTask(callback) {
        idle.add(callback);
        return { cancel: () => idle.delete(callback) };
      },
    },
  });
  const { useDailyFirstEntryAdNotice } = load("src/hooks/useDailyFirstEntryAdNotice.ts");
  const { useResumeGuestEntry } = load("src/hooks/useResumeGuestEntry.ts");
  const options = { userId: "first", isFree: true, ready: true };
  const render = (guest) =>
    h.render(() => {
      const pending = useDailyFirstEntryAdNotice({
        ...options,
        ready: options.ready && !guest?.date,
      });
      if (guest) useResumeGuestEntry({ ...guest, ready: options.ready });
      return pending;
    });
  return {
    alerts,
    errors,
    idle,
    listeners,
    options,
    render,
    storage,
    values,
    unmount: h.unmount,
    runIdle() {
      for (const callback of idle) {
        idle.delete(callback);
        callback();
      }
    },
    changeState(next) {
      state.currentState = next;
      for (const callback of listeners) callback(next);
    },
  };
}

test("the first free home visit shows one notice per account, separate from ad completion", () => {
  const ui = setup();
  ui.options.isFree = false;
  assert.equal(ui.render(), false);
  assert.equal(ui.idle.size, 0);
  ui.options.isFree = true;
  ui.options.ready = false;
  ui.render();
  assert.equal(ui.idle.size, 0);
  ui.options.ready = true;
  ui.render();
  ui.runIdle();
  assert.equal(ui.render(), true);
  assert.equal(ui.values.size, 0);
  const [notice] = ui.alerts;
  assert.match(notice.title, /하루 한 번/);
  assert.match(notice.message, /매일 첫 내역이 저장된 후 입력창을 닫을 때.*광고/);
  assert.match(notice.message, /저장 후 계속.*광고가 나오지 않아요/);
  assert.match(notice.message, /닫아도 저장한 내역은 그대로/);
  assert.doesNotMatch(notice.message, /끝까지|시청을 완료/);
  assert.match(notice.message, /자동으로 건너뛰/);
  assert.equal(notice.buttons.length, 1);
  ui.changeState("background");
  ui.changeState("active");
  ui.runIdle();
  assert.equal(ui.alerts.length, 1);
  notice.buttons[0].onPress();
  assert.equal(ui.render(), false);
  assert.equal(ui.values.size, 1);
  assert.doesNotMatch([...ui.values.keys()][0], /completed/);
  ui.unmount();

  const restarted = setup(ui.values);
  assert.equal(restarted.render(), false);
  restarted.options.userId = "second";
  assert.equal(restarted.render(), true);
  restarted.runIdle();
  assert.equal(restarted.alerts.length, 1);
  restarted.alerts[0].buttons[0].onPress();
  assert.equal(restarted.render(), false);
  restarted.options.userId = "first";
  assert.equal(restarted.render(), false);
  assert.equal(restarted.values.size, 2);
  restarted.unmount();
});

test("deferred notices wait for the foreground and cancel on navigation, Plus or unmount", () => {
  const ui = setup();
  ui.render();
  ui.changeState("background");
  ui.runIdle();
  assert.equal(ui.alerts.length, 0);
  ui.changeState("active");
  ui.options.ready = false;
  ui.render();
  ui.runIdle();
  assert.equal(ui.listeners.size, 0);
  ui.options.ready = true;
  ui.render();
  ui.options.isFree = false;
  ui.render();
  ui.runIdle();
  assert.equal(ui.alerts.length, 0);
  ui.options.isFree = true;
  ui.render();
  ui.unmount();
  ui.runIdle();
  assert.equal(ui.alerts.length, 0);
  assert.equal(ui.values.size, 0);
  assert.equal(ui.listeners.size, 0);
});

test("the initial push permission check is distinct from unsupported devices and read errors", async () => {
  for (const result of ["default", "unsupported", "error"]) {
    const h = hooks();
    const load = modules({
      react: h.react,
      "react-native": { AppState: { addEventListener: () => ({ remove() {} }) } },
      "src/lib/logAppError.ts": { logAppError() {} },
      "src/lib/notifications/pushNotificationDispatch.ts": {},
      "src/lib/notifications/pushNotifications.ts": {
        async readPushNotificationPermission() {
          if (result === "error") throw new Error("permission unavailable");
          return result;
        },
      },
      "src/hooks/useNotificationPreferences.ts": { useNotificationPreferences: () => ({}) },
    });
    const { useLedgerNotifications } = load("src/hooks/useLedgerNotifications.ts");
    const render = () => h.render(() => useLedgerNotifications("first"));
    assert.equal(render().isInitialPermissionCheckPending, true);
    await new Promise(setImmediate);
    const resolved = render();
    assert.equal(resolved.isInitialPermissionCheckPending, false);
    assert.equal(resolved.isSupported, result === "default");
    h.unmount();
  }
});

test("dismissing a notice still settles it if persistence fails", () => {
  const ui = setup();
  ui.storage.setItem = () => {
    throw Error("disk full");
  };
  ui.render();
  ui.runIdle();
  const [notice] = ui.alerts;
  assert.equal(notice.config.cancelable, true);
  notice.config.onDismiss();
  notice.buttons[0].onPress();
  assert.equal(ui.render(), false);
  assert.deepEqual(ui.errors, ["save_entry_ad_notice"]);
  ui.unmount();
});

test("guest registration resumes once without waiting for a notice or ad", () => {
  const ui = setup();
  const events = [];
  const guest = {
    date: "2026-12-13",
    selectedDate: "2026-12-13",
    onConsume: () => events.push("consume"),
    onOpen: () => events.push("open"),
  };
  ui.changeState("background");
  ui.render(guest);
  assert.deepEqual(events, []);
  ui.changeState("active");
  assert.equal(ui.render(guest), true);
  ui.render(guest);
  ui.runIdle();
  assert.deepEqual(events, ["consume", "open"]);
  assert.equal(ui.alerts.length, 0);
  ui.unmount();
  assert.equal(ui.listeners.size, 0);
});
