const assert = require("node:assert/strict");
const test = require("node:test");
const React = require("react");
const { native, loadSettings, nodes, renderTree } = require("./settingsViews.cjs");
const { hooks } = require("./annualReportHelpers.cjs");

const cash = ["온누리", "생활비", "급여통장"].map((name, index) => ({
  id: "cash" + index,
  name,
  kind: "cash",
  user_id: "me",
  book_id: "book",
  current_balance: 50000,
}));
function ui(assets = cash) {
  const h = hooks();
  const load = loadSettings({
    react: { ...React, ...h.react },
    "react-native": { ...native, Keyboard: { dismiss() {} } },
    "expo-crypto": { randomUUID: () => "id" },
    "src/components/AppMenu.tsx": { MenuView: "Menu" },
    "src/hooks/useAssetLinkOptions.ts": { useAssetLinkOptions: () => ({ portfolio: { assets } }) },
  });
  const { PaymentAssetField } = load("src/components/entryComposer/PaymentAssetField.tsx");
  const { PaymentAssetSettingsGroup } = load(
    "src/components/appSettings/PaymentAssetSettingsGroup.tsx",
  );
  const { paymentAssetState } = load("src/lib/payments/paymentAssets.ts");
  const draft = { type: "expense", amount: "9000", payment: { source: "onnuri" } };
  const render = (component) => h.render(() => nodes(renderTree(component())));
  const field = (rules) =>
    render(() =>
      PaymentAssetField({
        draft,
        canRemember: true,
        disabled: false,
        state: paymentAssetState(draft, assets, rules),
        onChange: (next) => {
          draft.payment = next;
        },
      }),
    );
  const settings = (rules, change, received = { onnuri: 100 }) =>
    render(() =>
      PaymentAssetSettingsGroup({
        settings: { bookId: "book", userId: "me", rules, change },
        received,
      }),
    );
  return { draft, field, settings };
}
const find = (items, type) => items.find((n) => n.type === type);
const text = (items) =>
  items
    .filter((n) => n.type === "Text")
    .map((n) => n.props.children)
    .join(" ");
const button = (items, label) =>
  items.find((n) => n.type === "Pressable" && n.props.accessibilityLabel === label);
const menus = (items) => items.filter((n) => n.type === "Menu");
const choose = (menu, event) => menu.props.onPressAction({ nativeEvent: { event } });

test("first payment has one-tap choices with opt-in off and previews the effect on the account", () => {
  const { field, draft } = ui(cash.slice(0, 2));
  const first = field();
  assert.ok(find(first, "Switch").props.disabled);
  button(first, "온누리").props.onPress();
  assert.equal(draft.payment.choice, "cash0");
  const chosen = field();
  assert.match(text(chosen), /9,000.*차감/);
  assert.equal(find(chosen, "Switch").props.value, false);
  find(chosen, "Switch").props.onValueChange(true);
  assert.equal(draft.payment.remember, true);
  button(field(), "연결 안 함").props.onPress();
  assert.equal(draft.payment.choice, null);
  assert.equal(find(field(), "Switch").props.value, false);
  assert.match(text(field()), /변동 없음/);
  assert.deepEqual(ui([]).field(), []);
});

test("a remembered app opens compactly and supports one-time change, replacement or removal", () => {
  const { field, draft } = ui(cash.slice(0, 2));
  const rules = { onnuri: { expense: "cash0" } };
  const compact = field(rules);
  assert.match(text(compact), /디지털온누리 기본/);
  assert.equal(find(compact, "Switch"), undefined);
  find(compact, "Pressable").props.onPress();
  const expanded = field(rules);
  assert.equal(find(expanded, "Switch").props.value, true);
  find(expanded, "Switch").props.onValueChange(false);
  assert.equal(draft.payment.remember, false);
  button(field(rules), "생활비").props.onPress();
  assert.match(text(field(rules)), /이번만/);
  assert.equal(find(field(rules), "Switch").props.value, false);
  find(field(rules), "Switch").props.onValueChange(true);
  assert.equal(draft.payment.choice, "cash1");
  assert.equal(draft.payment.remember, true);
  assert.doesNotMatch(text(field(rules)), /이번만/);
});

test("long lists use an accessible menu and do not select invalid IDs", () => {
  const { draft, field } = ui();
  const menu = find(field(), "Menu");
  assert.equal(menu.props.actions.length, cash.length + 1);
  choose(menu, "foreign");
  assert.equal(draft.payment.choice, undefined);
  choose(menu, "cash2");
  assert.match(text(field()), /급여통장/);
  choose(menu, "skip");
  assert.equal(draft.payment.choice, null);
  assert.match(text(field()), /연결 안 함/);
});

test("payment settings distinguish card and bank, including income, opt-out and removal", () => {
  const changes = [];
  const { settings } = ui();
  const screen = () =>
    settings({}, (...args) => {
      changes.push(args);
      return true;
    });
  const initial = screen();
  assert.match(text(initial), /디지털온누리.*출금 자산/);
  assert.match(
    text(settings({}, () => true, { ibk: 120, onnuri: 100 })),
    /디지털온누리.*출금 자산/,
  );
  assert.equal(menus(initial).length, 2);
  choose(menus(initial)[0], "ibk");
  const bank = screen();
  assert.match(text(bank), /IBK기업은행.*출금 자산.*입금 자산/);
  const [, expense, income] = menus(bank);
  choose(expense, "cash0");
  choose(income, "cash1");
  choose(expense, "skip");
  choose(income, "ask");
  assert.deepEqual(changes, [
    ["ibk", "expense", "cash0"],
    ["ibk", "income", "cash1"],
    ["ibk", "expense", null],
    ["ibk", "income", undefined],
  ]);
  const empty = ui([]);
  assert.deepEqual(empty.settings({}), []);
  const stale = empty.settings({ onnuri: { expense: "gone" } }, () => true);
  assert.match(text(stale), /사용 불가/);
});
