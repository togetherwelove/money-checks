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
  const load = modules({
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
    "src/components/TextLinkButton.tsx": { TextLinkButton: "Link" },
    "src/lib/nativeToast.ts": { showNativeToast() {} },
  });
  const { SubscriptionScreen } = load("src/screens/SubscriptionScreen.tsx");
  const { SubscriptionPageCopy } = load("src/constants/subscriptionPage.ts");
  function flatten(node) {
    if (Array.isArray(node)) return node.flatMap(flatten);
    if (!node?.props) return [];
    return [node, ...flatten(node.props.children)];
  }
  let restored = 0;
  const props = {
    hasAvailablePlusPackage: true,
    isPlusActive: false,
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
  assert.ok(nodes.some((node) => node.props.children === SubscriptionPageCopy.headline));
  assert.ok(nodes.some((node) => node.props.children === SubscriptionPageCopy.description));
  assert.ok(nodes.some((node) => node.props.label === "개인정보 처리방침"));
  assert.ok(nodes.some((node) => node.props.label === "이용약관"));
  nodes.find((node) => node.props.label === SubscriptionMessages.restoreAction).props.onPress();
  assert.equal(restored, 1);
  const purchase = nodes.find((node) => node.props.label === SubscriptionMessages.purchaseAction);
  assert.equal(purchase.props.onPress, props.onPurchasePlus);
  const active = flatten(SubscriptionScreen({ ...props, isPlusActive: true }));
  assert.equal(
    active.some((node) => node.props.label === SubscriptionMessages.purchaseAction),
    false,
  );
  assert.ok(active.some((node) => node.props.children === SubscriptionMessages.plusSummary));
  assert.ok(
    active.some((node) => node.props.children === SubscriptionMessages.activeRenewalNotice),
  );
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
        subscriptionTier: tier,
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
