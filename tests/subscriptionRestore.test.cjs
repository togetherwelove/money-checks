const { getThemeTestMock } = require("./themeTestMocks.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");
const root = path.join(__dirname, "..");

function evaluate(source, mocks = {}, globals = {}) {
  const exports = {};
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2020,
    },
  });
  vm.runInNewContext(outputText, {
    exports,
    process: { env: {} },
    ...globals,
    require: (name) =>
      getThemeTestMock(name) ??
      mocks[name] ??
      new Proxy({}, { get: (_, key) => (key === "__esModule" ? true : key) }),
  });
  return exports;
}
const { SubscriptionMessages, SubscriptionTiers } = evaluate(
  fs.readFileSync(path.join(root, "src/constants/subscription.ts"), "utf8"),
);

test("paywall shows renewal disclosures and restore without expanding, and never advertises a fallback price", () => {
  const jsx = (type, props) => ({ type, props });
  const { modules } = require("./annualReportHelpers.cjs");
  const platform = { OS: "ios" };
  const intro = { title: "새 구독 안내", description: "달라진 안내 문구" };
  let promotions = { plus_intro: intro };
  const load = modules({
    "src/contexts/AppPromotions.ts": { usePromotionCopy: () => promotions },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Platform: platform,
      View: "View",
      Text: "Text",
      StyleSheet: { create: (value) => value },
      Linking: { openURL: async () => {} },
    },
    "src/components/ActionButton.tsx": { ActionButton: "Purchase" },
    "src/components/KeyboardAwareScrollView.tsx": { KeyboardAwareScrollView: "Scroll" },
    "src/components/AppFooterContentInset.tsx": { AppFooterContentInset: "Footer" },
    "src/components/SubscriptionBenefits.tsx": { SubscriptionBenefits: "Benefits" },
    "src/components/appSettings/SettingsValueRow.tsx": { SettingsValueRow: "Status" },
    "src/components/appSettings/SettingsGroup.tsx": { SettingsGroup: "Group" },
    "src/components/TextLinkButton.tsx": { TextLinkButton: "Link" },
    "src/lib/nativeToast.ts": { showNativeToast() {} },
  });
  const { SubscriptionScreen } = load("src/screens/SubscriptionScreen.tsx");
  function flatten(node) {
    if (Array.isArray(node)) return node.flatMap(flatten);
    if (!node?.props) return [];
    return [node, ...flatten(node.props.children)];
  }
  let restored = 0;
  const props = {
    hasAvailablePlusPackage: true,
    isPlusActive: false,
    chatGptStatus: "연결됨",
    onOpenSubscriptionManagement: async () => {},
    onOpenChatGpt: () => {},
    onPurchasePlus: async () => {},
    onRestorePurchases: async () => {
      restored++;
    },
    plusPriceLabel: "₩1,000/월",
  };
  const nodes = flatten(SubscriptionScreen(props));
  assert.ok(nodes.some((node) => node.props.children === SubscriptionMessages.renewalNotice));
  platform.OS = "android";
  const android = flatten(SubscriptionScreen(props));
  assert.ok(
    android.some((node) => node.props.children === SubscriptionMessages.androidRenewalNotice),
  );
  assert.ok(!android.some((node) => node.props.children === SubscriptionMessages.renewalNotice));
  assert.equal(nodes.filter((node) => node.props.children === props.plusPriceLabel).length, 1);
  assert.ok(nodes.some((node) => node.props.children === intro.title));
  assert.ok(nodes.some((node) => node.props.children === intro.description));
  assert.ok(nodes.some((node) => node.props.label === "개인정보 처리방침"));
  assert.ok(nodes.some((node) => node.props.label === "이용약관"));
  nodes.find((node) => node.props.label === SubscriptionMessages.restoreAction).props.onPress();
  assert.equal(restored, 1);
  const purchase = nodes.find((node) => node.props.label === SubscriptionMessages.purchaseAction);
  assert.equal(purchase.props.onPress, props.onPurchasePlus);
  promotions = {};
  const hidden = flatten(SubscriptionScreen(props));
  assert.ok(!hidden.some((node) => node.props.children === intro.title));
  assert.ok(hidden.some((node) => node.props.onPress === props.onRestorePurchases));
  assert.ok(hidden.some((node) => node.props.onPress === props.onPurchasePlus));
  assert.ok(hidden.some((node) => node.props.children === props.plusPriceLabel));
  promotions = { plus_intro: intro };
  const active = flatten(SubscriptionScreen({ ...props, isPlusActive: true, billing: "renewing" }));
  assert.equal(nodes.find((n) => n.type === "Benefits").props.onOpenChatGpt, props.onOpenChatGpt);
  assert.equal(
    active.find((n) => n.props.label === "ChatGPT 연결").props.onPress,
    props.onOpenChatGpt,
  );
  assert.equal(
    active.some((node) => node.props.label === SubscriptionMessages.purchaseAction),
    false,
  );
  const management = active.find((node) => node.props.value === SubscriptionMessages.plusSummary);
  assert.equal(management.props.onPress, props.onOpenSubscriptionManagement);
  assert.ok(active.indexOf(management) < active.findIndex((n) => n.type === "Benefits"));
  assert.equal(active.find((n) => n.type === "Benefits").props.onOpenChatGpt, undefined);
  assert.equal(active.filter((n) => n.props.onPress === props.onOpenChatGpt).length, 1);
  assert.equal(
    active.find((n) => n.props.label === "ChatGPT 연결").props.value,
    props.chatGptStatus,
  );
  assert.ok(!active.some((node) => node.props.children === intro.title));
  assert.ok(active.some((node) => node.props.onPress === props.onRestorePurchases));
  assert.ok(
    active.some((node) => node.props.children === SubscriptionMessages.activeRenewalNotice),
  );
  for (const [billing, message] of [
    ["ending", SubscriptionMessages.endingNotice],
    ["account", SubscriptionMessages.accountNotice],
    ["permanent", SubscriptionMessages.permanentNotice],
  ]) {
    const granted = flatten(SubscriptionScreen({ ...props, isPlusActive: true, billing }));
    assert.ok(granted.some((node) => node.props.children === message));
    assert.equal(
      granted.some((node) => node.props.onPress === props.onOpenSubscriptionManagement),
      billing === "ending",
    );
    assert.ok(
      !granted.some(
        (node) =>
          node.props.children === SubscriptionMessages.activeRenewalNotice ||
          node.props.value === props.plusPriceLabel,
      ),
    );
  }
  const noPackage = flatten(SubscriptionScreen({ ...props, hasAvailablePlusPackage: false }));
  assert.equal(
    noPackage.some((node) => node.props.label === SubscriptionMessages.purchaseAction),
    false,
  );
  const { SettingsPage } = load("src/components/appSettings/SettingsPage.tsx");
  assert.equal(nodes[0].type, SettingsPage);
  assert.ok(flatten(SettingsPage(nodes[0].props)).some((node) => node.type === "Footer"));
  const unavailable = flatten(SubscriptionScreen({ ...props, plusPriceLabel: null }));
  assert.equal(
    unavailable.some((node) => node.props.label === SubscriptionMessages.purchaseAction),
    false,
  );
  assert.equal(
    unavailable.some((node) => node.props.children === SubscriptionMessages.heroPriceLabel),
    false,
  );
});

for (const tier of [SubscriptionTiers.free, SubscriptionTiers.plus]) {
  test(`account ${tier} always exposes restore and keeps Plus management`, () => {
    const jsx = (type, props) => ({ type, props });
    let restored = 0,
      managed = 0;
    const { AccountScreen } = evaluate(
      fs.readFileSync(path.join(root, "src/screens/AccountScreen.tsx"), "utf8"),
      {
        react: { useEffect: () => {}, useState: (initial) => [initial, () => {}] },
        "react/jsx-runtime": { jsx, jsxs: jsx },
        "react-native": {
          View: "View",
          Text: "Text",
          ScrollView: "ScrollView",
          StyleSheet: { create: (styles) => styles },
        },
        "../constants/subscription": { SubscriptionMessages, SubscriptionTiers },
        "../constants/chatGptConnection": { ChatGptCopy: { title: "ChatGPT 연결" } },
        "../constants/messages": { AppMessages: {} },
        "../lib/auth/applePrivateRelayEmail": evaluate(
          fs.readFileSync(path.join(root, "src/lib/auth/applePrivateRelayEmail.ts"), "utf8"),
        ),
        "../constants/keyboard": { KeyboardLayout: {} },
        "../constants/layout": { AppLayout: {} },
        "../constants/colors": { getAppColors: () => ({}) },
        "../constants/uiStyles": {
          getBrandPlusTextStyle: () => ({}),
          getUnderlineFormInputTextStyle: () => ({}),
        },
        "../constants/menuStyles": { getMenuStyles: () => ({ sections: { gap: 0 } }) },
        "../constants/settingsGroupStyles": {
          SettingsGroupDesign: {},
          getSettingsGroupStyles: () => ({ sections: { gap: 0 } }),
        },
      },
    );
    const nodes = [];
    const visit = (node) => {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node?.props) return;
      nodes.push(node);
      visit(node.props.children);
      visit(node.props.labelAccessory);
    };
    visit(
      AccountScreen({
        email: "user@example.com",
        chatGptStatus: tier === SubscriptionTiers.plus ? "연결됨" : "plus 전용",
        onOpenChatGpt: () => {},
        subscriptionTier: tier,
        billing: tier === SubscriptionTiers.plus ? "renewing" : "none",
        onRestorePurchases: async () => {
          restored++;
        },
        onOpenSubscriptionManagement: async () => {
          managed++;
        },
      }),
    );
    const restoreButtons = nodes.filter(
      (node) => node.props.accessibilityLabel === SubscriptionMessages.restoreAction,
    );
    assert.equal(restoreButtons.length, 1);
    assert.equal(restoreButtons[0].props.icon, "refresh-cw");
    restoreButtons[0].props.onPress();
    assert.equal(restored, 1);
    const manage = nodes.find((node) => node.props.label === SubscriptionMessages.manageAction);
    const chat = nodes.find((node) => node.props.label === "ChatGPT 연결");
    assert.equal(chat.props.value, tier === SubscriptionTiers.plus ? "연결됨" : "plus 전용");
    assert.equal(chat.props.accessibilityValue.text, chat.props.value);
    assert.equal(typeof chat.props.onPress, "function");
    assert.equal(Boolean(manage), tier === SubscriptionTiers.plus);
    if (manage) {
      manage.props.onPress();
      assert.equal(managed, 1);
    }
  });
}

// Execute the application's actual handler, preserving its result and error branching.
const app = ts.createSourceFile(
  "App.tsx",
  fs.readFileSync(path.join(root, "src/App.tsx"), "utf8"),
  ts.ScriptTarget.Latest,
  true,
  ts.ScriptKind.TSX,
);
let restoreInitializer;
function find(node) {
  if (ts.isVariableDeclaration(node) && node.name.getText(app) === "handleRestorePurchases")
    restoreInitializer = node.initializer.getText(app);
  ts.forEachChild(node, find);
}
find(app);
assert.ok(restoreInitializer);
for (const result of ["plus", "free", "error"]) {
  test(`restore ${result} displays the corresponding outcome`, async () => {
    const messages = [],
      errors = [];
    let calls = 0;
    const { run } = evaluate(
      `export const run = ${restoreInitializer};`,
      {},
      {
        SubscriptionMessages,
        SubscriptionTiers,
        subscription: {
          restorePurchases: async () => {
            calls++;
            if (result === "error") throw new Error("offline");
            return result;
          },
        },
        trackBlockingTask: (task) => task(),
        showNativeToast: (message) => messages.push(message),
        logAppError: (...args) => errors.push(args),
        session: { user: { id: "test-user" } },
      },
    );
    await run();
    assert.equal(calls, 1);
    assert.deepEqual(messages, [
      result === "plus"
        ? SubscriptionMessages.restoreSuccess
        : result === "free"
          ? SubscriptionMessages.inactiveRestoreMessage
          : SubscriptionMessages.restoreError,
    ]);
    assert.equal(errors.length, result === "error" ? 1 : 0);
  });
}
