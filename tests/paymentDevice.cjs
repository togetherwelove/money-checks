const { hooks, modules } = require("./annualReportHelpers.cjs");

const shortcut = "https://www.icloud.com/shortcuts/" + "a".repeat(32);
const action = "preparePaymentEntry";
const message = "카드 승인\n8,500원\n동네카페\n잔액 53,000원";
const tick = () => new Promise((resolve) => setImmediate(resolve));

function device({
  os = "ios",
  version = "27.0",
  url = shortcut,
  authoring = false,
  installed = true,
  supportsBankTransfers = true,
} = {}) {
  const h = hooks();
  const fields = new Map(),
    events = new Map(),
    notices = new Map();
  const urls = [],
    opened = [],
    saved = [],
    checked = [],
    dismissed = [],
    toasts = [],
    listeners = new Set(),
    states = new Set();
  let binding,
    serial = 0,
    writeFails = false,
    ackFails = false;
  const appStorage = {
    getItem: (key) => fields.get(key) ?? null,
    setItem: (key, value) => {
      if (writeFails) throw Error("disk");
      fields.set(key, value);
    },
    removeItem: (key) => fields.delete(key),
  };
  const subscribe = (set, listener) => {
    set.add(listener);
    return { remove: () => set.delete(listener) };
  };
  const appState = {
    currentState: "active",
    addEventListener: (_, listener) => subscribe(states, listener),
  };
  const setup = {
    supportsBankTransfers,
    configurePayments: (token, sources) => {
      if (!token || binding?.token !== token) notices.clear();
      binding = { token, sources };
    },
    configurePaymentRules: (token, sources, rules) => {
      setup.configurePayments(token, sources);
      binding.rules = rules;
    },
    readPayment: (token, id) => token === binding.token && notices.get(id),
    forgetPayment: (id) => notices.delete(id),
  };
  const intents = {
    isAvailable: () => true,
    getPendingInvocationsAsync: async () => Array.from(events.values()),
    removePendingInvocationAsync: async (id) => {
      if (ackFails) throw Error("ack");
      events.delete(id);
    },
    addAppIntentListener: (listener) => subscribe(listeners, listener),
  };
  const load = modules(
    {
      react: h.react,
      "react-native": {
        Platform: { OS: os, Version: version },
        AppState: appState,
        Linking: { openURL: (url) => urls.push(url) },
      },
      expo: {
        requireOptionalNativeModule: (name) =>
          installed && name === "AppIntentsSetup" ? setup : null,
      },
      "expo-crypto": { randomUUID: () => "pair-" + ++serial },
      "expo-app-intents": intents,
      "expo-notifications": { dismissNotificationAsync: async (id) => dismissed.push(id) },
      "src/lib/nativeToast.ts": { showNativeToast: (value) => toasts.push(value) },
      "src/lib/appStorage.ts": { appStorage },
    },
    {
      process: {
        env: {
          EXPO_PUBLIC_PAYMENT_SHORTCUT_URL: url,
          EXPO_PUBLIC_PAYMENT_SHORTCUT_AUTHORING: authoring ? "1" : "0",
        },
      },
    },
  );
  const { usePaymentNotifications } = load("src/hooks/usePaymentNotifications.ts");
  const { readPaymentLink } = load("src/lib/payments/paymentInbox.ts");
  const { paymentDraft } = load("src/lib/payments/paymentDraft.ts");
  const { EXPENSE_CATEGORIES } = load("src/constants/expenseCategories.ts");
  const options = {
    userId: "me",
    book: { id: "home", name: "가족" },
    entries: [],
    ready: true,
    canAdd: true,
    verifyAssets: async () => ({ assets: [] }),
    permissionState: "granted",
    quickDraft: (item) =>
      paymentDraft(item, options.userId, options.entries, EXPENSE_CATEGORIES, true),
    verifyDay: async (...args) => {
      checked.push(args);
      return [];
    },
    saveDraft: async (value) => {
      saved.push(value);
      return true;
    },
    openDraft: (item) => {
      opened.push(item);
      return true;
    },
  };
  const render = (next = {}) =>
    h.render(() => usePaymentNotifications(Object.assign(options, next)));
  const deliver = (source, text = message, createdAt = Date.now(), token = binding.token, kind) => {
    const id = "delivery-" + ++serial;
    const noticeId = "notice-" + serial;
    const event = { id, name: action, createdAt, params: { token, noticeId } };
    notices.set(noticeId, { source, text, kind });
    events.set(id, event);
    for (const listener of listeners) listener(event);
    return id;
  };
  return {
    render,
    opened,
    saved,
    checked,
    dismissed,
    async tap(id, quick = false) {
      render().onPaymentTap({ id, quick });
      await tick();
      render();
      await tick();
      return render();
    },
    urls,
    deliver,
    toasts,
    fields,
    events,
    notices,
    states,
    listeners,
    unmount: h.unmount,
    stored: () => readPaymentLink(appStorage),
    binding: () => binding,
    toggleWrite: (fail) => {
      writeFails = fail;
    },
    toggleAck: (fail) => {
      ackFails = fail;
    },
    switchState: (state) => {
      appState.currentState = state;
      for (const listener of states) listener(state);
    },
  };
}

module.exports = { device, shortcut, message, tick, action };
