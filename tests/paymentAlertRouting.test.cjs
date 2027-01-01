const assert = require("node:assert/strict");
const test = require("node:test");
const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const { PaymentConfig: config } = modules()("src/constants/paymentNotifications.ts");
const defaultAction = "expo.modules.notifications.actions.DEFAULT";
const tap = (id, actionIdentifier = defaultAction, trigger = null) => ({
  actionIdentifier,
  notification: {
    request: {
      identifier: id,
      trigger,
      content: { categoryIdentifier: config.alertCategory, data: {} },
    },
  },
});

test("Swift schedules an immediate local alert using the same opaque ID and category as Expo", () => {
  const source = (name) =>
    readFileSync(resolve(__dirname, "../app-intents", name + ".swift"), "utf8");
  const swift = source("PaymentAlert");
  const intent = source("PreparePaymentEntryIntent");
  assert.ok(swift.includes('let category = "' + config.alertCategory + '"'));
  assert.ok(swift.includes('let withdrawalCategory = "' + config.withdrawalCategory + '"'));
  const filter = source("PaymentNoticeFilter");
  assert.doesNotMatch(intent + filter, /\.excluded/);
  assert.match(
    intent,
    /PaymentAlert\.post\(id: invocationID, token: event.token, kind: event.kind\)/,
  );
  assert.match(filter, /guard !matches\("invalidAmount", in: filtered\)/);
  assert.match(filter, /transferSummary\(filtered, pattern: rules\["transferFields"\]\)/);
  assert.match(filter, /return \(filtered, deposit \? \.deposit : \.transfer\)/);
  assert.match(swift, /case \.deposit: content.title = depositTitle/);
  assert.match(swift, /case \.transfer: content.title = transferTitle/);
  assert.match(swift, /categoryIdentifier = kind == \.purchase \? category : withdrawalCategory/);
  assert.match(swift, /UNNotificationRequest\(identifier: id, content: content, trigger: nil\)/);
  assert.doesNotMatch(swift, /\.userInfo\s*=/);
  assert.match(
    intent,
    /let invocationID = await AppIntentDispatcher[\s\S]*PaymentAlert\.post\(id: invocationID/,
  );
  assert.doesNotMatch(intent, /continueInForeground/);
});

test("the actionable iOS category preserves the other categories, banners and authentication", async () => {
  const categories = new Map();
  let handler;
  const load = modules({
    "expo-constants": {},
    "expo-device": { isDevice: true },
    "react-native": { Platform: { OS: "ios" } },
    "expo-notifications": {
      setNotificationHandler: ({ handleNotification }) => {
        handler = handleNotification;
      },
      setNotificationCategoryAsync: async (id, actions) => categories.set(id, actions),
    },
    "./pushDeviceTokens": {},
  });
  await load("src/lib/notifications/pushNotifications.ts").registerNotificationActionCategories();
  assert.ok(categories.has("ledger_entry_change"));
  assert.deepEqual(
    Array.from(categories.get(config.withdrawalCategory), (a) => a.buttonTitle),
    ["등록 화면 열기"],
  );
  const actions = categories.get(config.alertCategory);
  assert.deepEqual(
    Array.from(actions, (a) => a.buttonTitle),
    ["등록 화면 열기", "바로 등록"],
  );
  assert.ok(
    actions.every((a) => a.options.opensAppToForeground && a.options.isAuthenticationRequired),
  );
  const options = await handler(tap("x").notification);
  assert.ok(options.shouldShowBanner && options.shouldShowList && !options.shouldSetBadge);
});

test("cold and live taps route once; push payloads and dismissals cannot request payment saves", async () => {
  const h = hooks(),
    calls = [],
    navigation = [];
  let received,
    respond,
    refresh = 0;
  const load = modules({
    react: h.react,
    "expo-notifications": {
      DEFAULT_ACTION_IDENTIFIER: defaultAction,
      addNotificationReceivedListener: (fn) => {
        received = fn;
        return { remove() {} };
      },
      addNotificationResponseReceivedListener: (fn) => {
        respond = fn;
        return { remove() {} };
      },
      clearLastNotificationResponse() {},
      getLastNotificationResponse: () => tap("cold"),
    },
    "src/lib/appStorage.ts": {},
    "src/lib/supabase.ts": {},
    "src/lib/logAppError.ts": { logAppError() {} },
  });
  const { useAppNotificationRouting } = load("src/hooks/useAppNotificationRouting.ts");
  h.render(() =>
    useAppNotificationRouting({
      visibleScreen: "calendar",
      ledgerState: { activeBook: null },
      notificationBadges: {
        snapshot: {},
        refresh: () => {
          refresh++;
        },
      },
      notifications: { registerActionCategories: async () => {} },
      markEntryNotificationsRead() {},
      navigateToStackScreen: (screen) => navigation.push(screen),
      returnToCalendarRoot: () => navigation.push("calendar"),
      onPaymentTap: ({ id, quick }) => calls.push([id, quick]),
    }),
  );
  await new Promise(setImmediate);
  respond(tap("cold"));
  received(tap("live").notification);
  respond(tap("live", config.openAction));
  respond(tap("direct", config.saveAction));
  const withdrawal = tap("bank", config.saveAction);
  withdrawal.notification.request.content.categoryIdentifier = config.withdrawalCategory;
  respond(withdrawal);
  withdrawal.actionIdentifier = defaultAction;
  respond(withdrawal);
  respond(tap("dismissed", "dismiss"));
  assert.equal(refresh, 0);
  assert.deepEqual(navigation, []);
  respond(tap("remote", config.saveAction, { type: "push" }));
  assert.deepEqual(calls, [
    ["cold", false],
    ["live", false],
    ["direct", true],
    ["bank", false],
  ]);
  assert.deepEqual(navigation, ["calendar"]);
  h.unmount();
});
