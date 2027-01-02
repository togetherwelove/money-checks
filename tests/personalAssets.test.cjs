const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, nodes, renderTree } = require("./settingsViews.cjs");
const load = modules();
const { AssetCopy, AssetKinds } = load("src/constants/assets.ts");

test("asset and loan fields distinguish empty input from zero and preserve invalid pasted text", () => {
  const { formatDecimalAmountInput } = load("src/utils/amount.ts");
  for (const input of ["", "0", "12.3.4", "abc"]) {
    assert.equal(formatDecimalAmountInput(input, "KRW"), input);
  }
  assert.equal(formatDecimalAmountInput("1000.", "KRW"), "1,000.");
  assert.equal(formatDecimalAmountInput("1000.50", "KRW"), "1,000.50");
});

test("debt choices are loan and other debt, and other debt reduces net worth", () => {
  assert.deepEqual(
    Array.from(
      AssetKinds.filter((kind) => kind.group === "debt"),
      (kind) => kind.id,
    ),
    ["loan", "other-debt"],
  );
  assert.equal(
    portfolioSummary(
      {
        assets: [{ id: "other", kind: "other-debt", current_balance: 1000, deleted_on: null }],
        valuations: [
          { asset_id: "other", valued_on: "2026-01-01", amount: 1000, created_at: "2026-01-01" },
        ],
      },
      "2026-01-01",
    ).net,
    -1000,
  );
});
const {
  adjustAssetAmount,
  createAssetDraft,
  assetAmount,
  assetDraftError,
  portfolioSummary,
  draftFromAsset,
} = load("src/utils/assets.ts");

test("asset differences add and subtract exactly within the allowed amount range", () => {
  assert.equal(adjustAssetAmount("100000", "15000", true), "85000");
  assert.equal(adjustAssetAmount("0.1", "0.2", false), "0.3");
  assert.equal(adjustAssetAmount("100", "100", true), "0");
  assert.equal(adjustAssetAmount("100", "101", true), null);
  assert.equal(adjustAssetAmount("9999999999999", "0.01", false), null);
  assert.equal(adjustAssetAmount("", "100", false), null);
});

test("stock quantities, property shares and zero balances are valued without creating income", () => {
  const stock = { ...createAssetDraft("stock"), name: "주식", quantity: "1.5", unitPrice: "20000" };
  assert.equal(assetDraftError(stock), null);
  assert.equal(assetAmount(stock), 30000);
  const property = {
    ...createAssetDraft("property"),
    name: "우리 집",
    amount: "600000000",
    share: "50",
  };
  assert.equal(assetAmount(property), 300000000);
  assert.equal(assetDraftError({ ...createAssetDraft(), name: "통장", amount: "0" }), null);
  for (const extra of [
    { share: "0" },
    { share: "101" },
    { amount: "-1" },
    { amount: "Infinity" },
  ]) {
    assert.ok(assetDraftError({ ...property, ...extra }));
  }
  assert.ok(assetDraftError({ ...stock, quantity: "-1" }));
  assert.ok(assetDraftError({ ...stock, averagePrice: "invalid" }));
});

const assets = [
  {
    id: "house",
    kind: "property",
    current_balance: 350000000,
    name: "집",
    note: "",
    deleted_on: null,
  },
  { id: "loan", kind: "loan", current_balance: 90000000, name: "대출", note: "", deleted_on: null },
  {
    id: "car",
    kind: "car",
    current_balance: 20000000,
    name: "자동차",
    note: "",
    deleted_on: "2026-03-10",
  },
];
const valuation = (asset_id, valued_on, amount, details = {}) => ({
  id: `${asset_id}-${valued_on}`,
  asset_id,
  valued_on,
  amount,
  details,
  created_at: valued_on,
});
const portfolio = {
  assets,
  valuations: [
    valuation("house", "2026-01-15", 300000000, { amount: "600000000", share: "50" }),
    valuation("house", "2026-03-05", 350000000),
    valuation("loan", "2026-01-15", 100000000),
    valuation("loan", "2026-02-05", 90000000),
    valuation("car", "2026-02-01", 20000000),
  ],
};

test("net worth uses current balances and excludes deleted assets regardless of valuation history", () => {
  assert.deepEqual(
    { ...portfolioSummary(portfolio) },
    { total: 350000000, debt: 90000000, net: 260000000 },
  );
  assert.equal(portfolioSummary({ ...portfolio, valuations: [] }).net, 260000000);
});

test("editing retains holding inputs and records a new valuation as of today by default", () => {
  const draft = draftFromAsset(assets[0], portfolio.valuations[0]);
  assert.equal(draft.amount, "600000000");
  assert.equal(draft.share, "50");
  assert.equal(draft.name, "집");
  assert.notEqual(draft.date, "2026-01-15");
});

test("same-day revisions retain history and the latest revision determines net worth", () => {
  const first = { ...valuation("cash", "2026-03-10", 100), created_at: "2026-03-10T09:00:00Z" };
  const second = { ...valuation("cash", "2026-03-10", 200), created_at: "2026-03-10T10:00:00Z" };
  const snapshot = {
    assets: [{ id: "cash", kind: "cash", current_balance: 200, deleted_on: null }],
    valuations: [second, first],
  };
  assert.equal(portfolioSummary(snapshot, "2026-03-10").net, 200);
  assert.equal(snapshot.valuations.length, 2);
});

function editor(save, props = {}) {
  const state = hooks(),
    alerts = [],
    closed = [],
    refreshed = [];
  const jsx = (type, props) => ({ type, props });
  const component = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Alert: { alert: (...args) => alerts.push(args) },
      Switch: "Switch",
      Pressable: "Button",
      Text: "Text",
      View: "View",
    },
    "src/constants/assetStyles.ts": { getAssetStyles: () => ({}) },
    "./AssetEditorFrame": { AssetEditorFrame: "EditorFrame" },
    "src/components/KeyboardAwareScrollView.tsx": { KeyboardAwareScrollView: "Scroll" },
    "src/components/assets/AssetDraftFields.tsx": { AssetDraftFields: "Fields" },
    "src/lib/personalAssets.ts": {
      savePersonalAsset: save,
      deletePersonalAsset: async () => {},
    },
  })("src/components/assets/AssetEditorSheet.tsx").AssetEditorSheet;
  const render = () =>
    state.render(() =>
      component({
        asset: null,
        history: [],
        bookId: "book",
        userId: "owner",
        ...props,
        onClose: () => closed.push(true),
        onSaved: async () => refreshed.push(true),
      }),
    );
  const fields = () =>
    render().props.children.props.children[0].props.children.find(
      (child) => child?.type === "Fields",
    ).props;
  return { render, fields, alerts, closed, refreshed, unmount: state.unmount };
}

test("asset sheet shows seven kinds with cash and savings combined", () => {
  const ui = editor(async () => {});
  const nodes = (node) =>
    Array.isArray(node)
      ? node.flatMap(nodes)
      : node?.props
        ? [node, ...nodes(node.props.children)]
        : [];
  const choices = nodes(ui.render()).filter((node) => node.props.accessibilityRole === "radio");
  assert.deepEqual(
    choices.map((node) => node.props.children.props.children),
    ["현금·저축", "투자 계좌", "부동산", "자동차", "기타 자산", "대출", "기타 부채"],
  );
  ui.unmount();
});

test("asset sheet explains invalid amounts and property shares until corrected", () => {
  const ui = editor(async () => {});
  const message = () =>
    ui
      .render()
      .props.children.props.children.find((node) => node?.props?.accessibilityRole === "alert")
      ?.props.children;
  ui.fields().update("name", "집");
  assert.equal(message(), undefined);
  ui.fields().update("amount", "1.2.3");
  assert.equal(message(), AssetCopy.invalidAmount);
  ui.fields().update("amount", "1000");
  ui.fields().update("kind", "property");
  ui.fields().update("share", "101");
  assert.equal(message(), AssetCopy.invalidShare);
  assert.equal(ui.render().props.action.disabled, true);
  ui.fields().update("share", "50");
  assert.equal(message(), undefined);
  assert.equal(ui.render().props.action.disabled, false);
  ui.unmount();
});

test("asset sheet confirms dirty dismissal, locks duplicate saves and retains input on failure", async () => {
  let rejectSave,
    calls = 0;
  const ui = editor(() => {
    calls++;
    return new Promise((_, reject) => {
      rejectSave = reject;
    });
  });
  ui.fields().update("name", "급여 통장");
  ui.fields().update("amount", "1000");
  let tree = ui.render();
  assert.equal(tree.type, "EditorFrame");
  assert.equal(tree.props.requiresCloseConfirmation, true);
  tree.props.onClose();
  assert.equal(ui.alerts.length, 1);
  assert.equal(ui.closed.length, 0);
  tree.props.action.onPress();
  tree.props.action.onPress();
  assert.equal(calls, 1);
  tree = ui.render();
  assert.equal(tree.props.dismissible, false);
  assert.equal(ui.fields().onToggleDetails, undefined);
  tree.props.onClose();
  assert.equal(ui.alerts.length, 1);
  rejectSave(new Error("offline"));
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.fields().draft.name, "급여 통장");
  assert.equal(ui.fields().draft.amount, "1000");
  assert.equal(ui.render().props.action.loading, false);
  assert.equal(ui.closed.length, 0);
  assert.equal(ui.refreshed.length, 0);
  ui.unmount();
});

test("successful asset saves close the sheet and refresh the personal portfolio", async () => {
  const ui = editor(async () => {});
  ui.fields().update("name", "통장");
  ui.fields().update("amount", "0");
  ui.render().props.action.onPress();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(ui.closed.length, 1);
  assert.equal(ui.refreshed.length, 1);
  ui.unmount();
});

test("persistence only invokes asset RPCs, propagates failures and paginates complete history", async () => {
  const calls = [];
  const client = modules({
    "src/lib/supabase.ts": {
      supabase: {
        rpc: async (name, args) => {
          calls.push([name, args]);
          return { error: null };
        },
        from: (table) => ({
          select: () => ({
            eq: (column, owner) => ({
              order(orderColumn) {
                assert.ok(
                  table === "asset_monthly_snapshots"
                    ? ["asset_id", "month_end"].includes(orderColumn)
                    : table === "ledger_asset_movements"
                      ? ["asset_id", "entry_id"].includes(orderColumn)
                      : orderColumn === "id",
                );
                return this;
              },
              range: async (start) => {
                calls.push([table, column, owner, start]);
                return {
                  data:
                    start === 0
                      ? Array.from({ length: 1000 }, (_, index) => ({ id: `${table}-${index}` }))
                      : [{ id: "last" }],
                  error: null,
                };
              },
            }),
          }),
        }),
      },
    },
  })("src/lib/personalAssets.ts");
  await client.savePersonalAsset(null, { ...createAssetDraft(), name: "통장", amount: "1000" });
  await client.deletePersonalAsset("asset");
  assert.equal(calls[0][0], "save_personal_asset");
  assert.equal(calls[1][0], "delete_personal_asset");
  const result = await client.fetchPersonalAssets("owner");
  assert.equal(result.assets.length, 1001);
  assert.equal(result.valuations.length, 1001);
  const from = calls.length;
  const balances = await client.fetchPersonalAssets("owner", "balances");
  assert.equal(balances.assets.length, 1001);
  assert.equal(balances.valuations.length, 0);
  assert.ok(calls.slice(from).every(([table]) => table === "personal_assets"));
  assert.ok(calls.slice(2).every((call) => call[0] !== "asset_monthly_snapshots"));
  assert.ok(calls.slice(2).every((call) => call[1] === "book_id" && call[2] === "owner"));
  const failed = modules({
    "src/lib/supabase.ts": { supabase: { rpc: async () => ({ error: new Error("failed") }) } },
  })("src/lib/personalAssets.ts");
  await assert.rejects(failed.deletePersonalAsset("asset"), /failed/);
});

test("refresh ignores an old account response and removes its foreground subscription", async () => {
  const state = hooks();
  const requests = [],
    removed = [];
  const usePersonalAssets = modules({
    "src/lib/ledgerBooks.ts": { fetchLedgerBookMembers: async () => [] },
    react: state.react,
    "@react-navigation/native": { useIsFocused: () => true },
    "react-native": {
      AppState: { addEventListener: () => ({ remove: () => removed.push(true) }) },
    },
    "src/lib/personalAssets.ts": {
      fetchPersonalAssets: (user) => new Promise((resolve) => requests.push({ user, resolve })),
    },
  })("src/hooks/usePersonalAssets.ts").usePersonalAssets;
  const withoutBook = state.render(() => usePersonalAssets(null));
  await withoutBook.refresh();
  assert.equal(withoutBook.loading, false);
  assert.equal(withoutBook.error, null);
  assert.equal(requests.length, 0);
  state.render(() => usePersonalAssets("first"));
  state.render(() => usePersonalAssets("second"));
  requests[1].resolve({ assets: [{ id: "second" }], valuations: [] });
  await new Promise((resolve) => setImmediate(resolve));
  requests[0].resolve({ assets: [{ id: "first" }], valuations: [] });
  await new Promise((resolve) => setImmediate(resolve));
  const current = state.render(() => usePersonalAssets("second"));
  assert.equal(current.portfolio.assets[0].id, "second");
  state.unmount();
  assert.equal(removed.length, 2);
});

function renderDraftFields(ui) {
  const state = hooks();
  const { AssetDraftFields } = loadSettings({
    react: state.react,
    "src/components/assets/AssetLinkMenu.tsx": { AssetLinkMenu: "Menu" },
    "src/components/EntryDateSelector.tsx": { EntryDateSelector: "Date" },
    "src/hooks/useAssetLinkOptions.ts": {
      useAssetLinkOptions: () => ({ portfolio: { assets: [] } }),
    },
  })("src/components/assets/AssetDraftFields.tsx");
  const read = () => state.render(() => nodes(renderTree(AssetDraftFields(ui.fields()))));
  const field = (label) => read().find((node) => node.props.accessibilityLabel === label)?.props;
  return { read, field, clear: (label) => field(AssetCopy.clearInput(label)) };
}

test("clearing a populated asset field refocuses just that field and never saves the draft", () => {
  const ui = editor(() => assert.fail("clear must not save"));
  const { field, clear } = renderDraftFields(ui);
  assert.equal(clear(AssetCopy.amount), undefined);
  field(AssetCopy.content).onChangeText("생활비, 예비비");
  field(AssetCopy.amount).onChangeText("12,345.50");
  assert.equal(ui.fields().draft.amount, "12345.50");
  assert.equal(field(AssetCopy.amount).value, "12,345.50");
  let focused = false;
  field(AssetCopy.amount).ref.current = {
    focus: () => {
      focused = true;
    },
  };
  clear(AssetCopy.amount).onPress();
  assert.equal(focused, true);
  assert.equal(field(AssetCopy.amount).value, "");
  assert.equal(clear(AssetCopy.amount), undefined);
  assert.equal(ui.fields().draft.name, "생활비, 예비비");
  assert.equal(ui.render().props.action.disabled, true);
  field(AssetCopy.amount).onChangeText("0");
  assert.equal(ui.render().props.action.disabled, false);
  clear(AssetCopy.amount).onPress();
  ui.fields().onToggleDetails();
  field(AssetCopy.note).onChangeText("첫 줄\n둘째 줄");
  clear(AssetCopy.note).onPress();
  assert.equal(ui.fields().draft.note, "");
  clear(AssetCopy.content).onPress();
  assert.equal(ui.fields().draft.name, "");
  ui.unmount();
});

test("clearing a balance adjustment resets its error without changing the balance or loan terms", () => {
  const ui = editor(() => assert.fail("clear must not save"), {
    asset: { id: "loan", kind: "loan", user_id: "owner", name: "대출", note: "" },
    history: [
      {
        amount: 100,
        details: { amount: "100", repayment: "annuity", rate: "3.5", monthlyPayment: "20" },
      },
    ],
  });
  const { read, field, clear } = renderDraftFields(ui);
  field(AssetCopy.amountDifference).onChangeText("1,000");
  read()
    .find((node) => node.props.children?.props?.children === AssetCopy.subtractDifference)
    .props.onPress();
  const hasError = () => read().some((node) => node.props.children === AssetCopy.invalidAdjustment);
  assert.equal(hasError(), true);
  clear(AssetCopy.amountDifference).onPress();
  assert.equal(hasError(), false);
  assert.equal(field(AssetCopy.amountDifference).value, "");
  assert.equal(ui.fields().draft.amount, "100");
  clear(AssetCopy.rate).onPress();
  assert.equal(ui.fields().draft.rate, "");
  assert.equal(ui.fields().draft.monthlyPayment, "20");
  ui.unmount();
});

test("asset sharing starts private, persists only on save and foreign assets are read-only", async () => {
  const calls = [];
  const ui = editor(async (...args) => calls.push(args));
  const toggle = nodes(ui.render()).find((node) => node.type === "Switch");
  assert.equal(toggle.props.value, false);
  ui.fields().update("name", "cash");
  ui.fields().update("amount", "100");
  toggle.props.onValueChange(true);
  assert.equal(calls.length, 0);
  ui.render().props.action.onPress();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(calls[0][2], "book");
  assert.equal(calls[0][3], true);
  ui.unmount();
  const viewer = editor(async () => assert.fail("foreign asset must not save"), {
    asset: {
      id: "foreign",
      user_id: "other",
      kind: "cash",
      name: "cash",
      note: "",
      is_shared: true,
    },
    history: [{ details: { amount: "100" }, amount: 100 }],
  });
  assert.equal(viewer.render().props.action, undefined);
  assert.equal(nodes(viewer.render()).find((node) => node.type === "Switch").props.disabled, true);
  assert.equal(viewer.fields().disabled, true);
  const { read: readFields, clear } = renderDraftFields(viewer);
  const details = readFields().find((node) => node.type === "Pressable");
  assert.equal(details.props.disabled, false);
  details.props.onPress();
  assert.equal(viewer.fields().expanded, true);
  assert.equal(clear(AssetCopy.amount), undefined);
  assert.equal(clear(AssetCopy.content), undefined);
  const inputs = readFields().filter((node) => node.type === "TextInput");
  assert.ok(inputs.some((node) => node.props.multiline));
  assert.ok(inputs.every((node) => !node.props.editable));
  viewer.unmount();
});

test("investment account totals replace holding inputs and retain legacy valuations", () => {
  const draft = { ...createAssetDraft("stock"), name: "증권계좌", amount: "12500000" };
  assert.equal(assetAmount(draft), 12500000);
  assert.equal(assetDraftError(draft), null);
  const legacy = draftFromAsset(
    { kind: "stock", name: "기존 주식", note: "" },
    {
      amount: 30000,
      details: { quantity: "1.5", unitPrice: "20000", averagePrice: "10000" },
    },
  );
  assert.equal(legacy.amount, "30000");
  assert.equal(assetAmount(legacy), 30000);
  assert.equal(assetDraftError(legacy), null);
  assert.equal(assetAmount({ ...legacy, amount: "40000" }), 40000);
});
