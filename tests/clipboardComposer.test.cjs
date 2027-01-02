const { getThemeTestMock } = require("./themeTestMocks.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { test } = require("node:test");
const ts = require("typescript");

function mountComposer(initial = {}, disabled = false, props = {}) {
  let draft = {
    amount: "",
    content: "",
    note: "",
    categoryId: "",
    photoAttachments: [],
    ...initial,
  };
  const writes = [],
    alerts = [],
    states = [],
    effects = [];
  let handle,
    saves = 0,
    resets = 0;
  const stateValues = [];
  const refValues = [];
  let refIndex = 0;
  let stateIndex = 0;
  const jsx = (type, props) => ({ type, props });
  let requestNumber = 0;
  const mocks = {
    "../../lib/nativeToast": { showNativeToast: (message) => props.onToast?.(message) },
    "../lib/entryComposerDraftStorage": props.storage ?? {
      persistEntryComposerDraft() {},
      clearEntryComposerDraft() {},
    },
    "expo-crypto": { randomUUID: () => `mock-id-${++requestNumber}` },
    "./EntryComposerSheet": { EntryComposerSheet: "Sheet" },
    "./EntryComposerHeader": { EntryComposerHeader: "Header" },
    "./EntryComposerPanel": { EntryComposerPanel: "Panel" },
    "../ActionButton": { ActionButton: "ActionButton" },
    "../../hooks/useAssetLinkOptions": {
      useAssetLinkOptions: () =>
        props.assetOptions ?? {
          loading: false,
          error: false,
          portfolio: { assets: [{ id: "cash", kind: "cash" }] },
          retry() {},
        },
    },
    "../../hooks/useLedgerCategories": {
      useLedgerCategories: () =>
        props.categories ?? [{ id: "food", label: "Food", type: "expense" }],
    },
    "../lib/currencyPreference": { resolveDisplayCurrency: () => "KRW" },
    "../../lib/currencyPreference": { resolveDisplayCurrency: () => "KRW" },
    react: {
      useState: (value) => {
        const index = stateIndex++;
        if (!(index in stateValues))
          stateValues[index] = typeof value === "function" ? value() : value;
        return [
          stateValues[index],
          (next) => {
            states.push(next);
            stateValues[index] = typeof next === "function" ? next(stateValues[index]) : next;
          },
        ];
      },
      useRef: (current) => (refValues[refIndex++] ??= { current }),
      useEffect: (effect) => effects.push(effect),
      useImperativeHandle: (_, factory) => {
        handle = factory();
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Pressable: "Pressable",
      View: "View",
      Modal: "Modal",
      Text: "Text",
      TextInput: "TextInput",
      StyleSheet: { create: (styles) => styles },
      Keyboard: { dismiss() {} },
      Alert: { alert: (...args) => alerts.push(args) },
    },
    "../../hooks/useEntryComposer": {
      useEntryComposer: () => ({
        draft,
        update(field, value) {
          draft = { ...draft, [field]: value };
        },
        recentCashAssetId: props.recentCashAssetId,
        members: props.members ?? [{ userId: "self", displayName: "Me" }],
        targetMemberMissing: props.targetMemberMissing ?? false,
        membersLoading: props.membersLoading ?? false,
        membersFailed: props.membersFailed ?? false,
        setDraft: (value) => {
          draft = typeof value === "function" ? value(draft) : value;
          writes.push(draft);
        },
        reset(rememberAsset, next) {
          props.onReset?.(rememberAsset);
          resets++;
          draft = {
            ...load(path.join(__dirname, "../src/utils/ledgerEntries.ts")).createDraft(
              props.selectedDate ?? "2026-10-24",
              "self",
            ),
            ...next,
          };
        },
      }),
    },
  };
  function load(file) {
    if (file.endsWith(".json")) return JSON.parse(fs.readFileSync(file, "utf8"));
    const exports = {};
    const source = ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText;
    vm.runInNewContext(source, {
      exports,
      Date,
      process: { env: {} },
      requestAnimationFrame: props.requestFrame ?? ((callback) => callback()),
      cancelAnimationFrame: props.cancelFrame ?? (() => {}),
      require: (name) => {
        const themeMock = getThemeTestMock(name);
        if (themeMock) return themeMock;
        if (mocks[name]) return mocks[name];
        if (name === "./EntryComposerForm")
          return load(path.resolve(path.dirname(file), `${name}.tsx`));
        if (
          path.resolve(path.dirname(file), name).includes(`${path.sep}constants${path.sep}`) ||
          name.endsWith(".json") ||
          name.includes("/utils/") ||
          name === "./recoverEntryEdit" ||
          name === "../../lib/payments/paymentDraft" ||
          name === "../../lib/payments/paymentAssets" ||
          name === "../recentEntryAsset" ||
          name === "../../hooks/useEntryDraftPersistence" ||
          name === "../../lib/tutorialTargets" ||
          name === "./amount" ||
          name === "./currency" ||
          name === "./ledgerEntries" ||
          name === "../lib/installments"
        )
          return load(
            path.resolve(path.dirname(file), name.endsWith(".json") ? name : `${name}.ts`),
          );
        return new Proxy({}, { get: (_, key) => (key === "__esModule" ? true : () => null) });
      },
    });
    return exports;
  }
  const { EntryComposer } = load(
    path.join(__dirname, "../src/components/entryComposer/EntryComposer.tsx"),
  );
  const nodes = [];
  function visit(node) {
    if (Array.isArray(node)) {
      node.forEach(visit);
      return;
    }
    if (!node?.props) return;
    nodes.push(node);
    visit(node.props.header);
    if (node.type?.name === "EntryComposerForm") visit(node.type(node.props));
    visit(node.props.children);
  }
  function render() {
    stateIndex = 0;
    refIndex = 0;
    nodes.length = 0;
    visit(
      EntryComposer({
        sheet: { visible: true, onClose() {} },
        selectedDate: "2026-10-24",
        userId: "self",
        disabled,
        onSave: () => {
          saves++;
        },
        ...props,
      }),
    );
  }
  render();
  const cleanups = effects
    .splice(0)
    .map((effect) => effect())
    .filter(Boolean);
  const flushEffects = () =>
    effects.splice(0).forEach((effect) => {
      const cleanup = effect();
      if (cleanup) cleanups.push(cleanup);
    });
  return {
    get handle() {
      return handle;
    },
    get draft() {
      return draft;
    },
    resets: () => resets,
    render,
    flushEffects,
    writes,
    alerts,
    states,
    nodes,
    saves: () => saves,
    unmount: () => cleanups.forEach((cleanup) => cleanup()),
  };
}

test("payment import persists before opening, never auto-saves or overwrites a busy composer", () => {
  const writes = [];
  const payment = { id: "notice", content: "동네카페", amount: 8500, date: "2026-10-23" };
  const props = {
    bookId: "book",
    sheet: { visible: false },
    recentCashAssetId: "cash",
    storage: {
      persistEntryComposerDraft(...args) {
        writes.push(args[3]);
      },
    },
  };
  const ui = mountComposer({}, false, props);
  assert.equal(ui.handle.importPayment(payment, []), true);
  assert.equal(writes.at(-1).requestId, payment.id);
  assert.equal(ui.draft.amount, "8500");
  assert.equal(ui.draft.date, payment.date);
  assert.equal(ui.draft.assetLink, undefined);
  assert.equal(ui.saves(), 0);
  ui.render();
  assert.equal(ui.handle.importPayment({ ...payment, id: "another" }, []), false);
  assert.equal(ui.handle.importPayment(payment, []), true);
  assert.equal(
    mountComposer({ content: "내 초안" }, false, props).handle.importPayment(payment, []),
    false,
  );
  assert.equal(
    mountComposer({}, false, { ...props, sheet: { visible: true } }).handle.importPayment(
      payment,
      [],
    ),
    false,
  );
  const full = mountComposer({}, false, {
    ...props,
    storage: {
      persistEntryComposerDraft() {
        throw Error("full");
      },
    },
  });
  assert.equal(full.handle.importPayment(payment, []), false);
  assert.equal(full.draft.content, "");
});

test("a salary alert opens the income composer and persists its editable draft without saving", () => {
  const incoming = {
    id: "salary",
    type: "income",
    content: "급여",
    amount: 3250000,
    date: "2026-12-30",
    reviewOnly: true,
  };
  let stored;
  const ui = mountComposer({}, false, {
    bookId: "book",
    sheet: { visible: false },
    categories: [{ type: "income", label: "급여", id: "income-salary" }],
    storage: {
      persistEntryComposerDraft(...args) {
        stored = args[3];
      },
    },
  });
  assert.equal(ui.handle.importPayment(incoming, []), true);
  assert.equal(ui.draft.type, "income");
  assert.equal(ui.draft.categoryId, "income-salary");
  assert.equal(ui.draft.amount, "3250000");
  assert.equal(stored.type, "income");
  assert.equal(stored.requestId, incoming.id);
  assert.equal(ui.saves(), 0);
});

const sheetHeader = (ui) => ui.nodes[0].props.header.props;

test("payment confirmation blocks an unresolved asset and remembers it only after a successful save", async () => {
  const saved = [],
    changed = [],
    remembered = [],
    toasts = [];
  const account = {
    id: "market",
    book_id: "book",
    kind: "cash",
    current_balance: 12000,
    user_id: "self",
  };
  let success = false;
  const ui = mountComposer(
    {
      requestId: "purchase",
      amount: "9000",
      content: "닭집",
      type: "expense",
      categoryId: "food",
      date: "2027-01-01",
      targetMemberId: "self",
      installmentMonths: 1,
      payment: { source: "onnuri" },
    },
    false,
    {
      bookId: "book",
      recentCashAssetId: "manual",
      assetOptions: { portfolio: { assets: [account] }, retry() {} },
      paymentAssets: {
        change: (...args) => {
          changed.push(args);
          return false;
        },
      },
      onSave: async (next) => {
        saved.push(next);
        return success;
      },
      onReset: (flag) => remembered.push(flag),
      onToast: (value) => toasts.push(value),
    },
  );
  assert.equal(sheetHeader(ui).actionDisabled, true);
  await sheetHeader(ui).onAction();
  assert.equal(saved.length, 0);
  const field = ui.nodes.find((node) => node.props.state?.source === "onnuri");
  field.props.onChange({ source: "onnuri", choice: "market", remember: true });
  ui.render();
  assert.equal(sheetHeader(ui).actionDisabled, false);
  await sheetHeader(ui).onAction();
  assert.equal(changed.length, 0);
  assert.equal(remembered.length, 0);
  ui.render();
  success = true;
  await sheetHeader(ui).onAction();
  assert.equal(saved.length, 2);
  for (const entry of saved) {
    assert.equal(entry.assetLink.cashAssetId, "market");
    assert.equal(entry.assetLink.requestId, "purchase");
    assert.equal(entry.requestId, "purchase");
    assert.equal(entry.payment, undefined);
  }
  assert.deepEqual(changed, [["onnuri", "expense", "market"]]);
  assert.deepEqual(remembered, [false]);
  assert.match(toasts.at(-1), /내역은 저장/);
  assert.equal(ui.draft.payment, undefined);
});

const bodySaveButton = (ui) =>
  ui.nodes.find((node) => node.type === "ActionButton" && node.props.label === "저장 후 계속");
const detailsButton = (ui) =>
  ui.nodes.find((node) => node.props.accessibilityLabel === "추가 정보");

const imported = {
  date: "2026-09-01",
  amount: "8500",
  content: "Lunch",
  type: "expense",
  categoryId: "",
  note: "",
  photoAttachments: [],
};
const existing = {
  ...imported,
  id: "existing-entry",
  amount: 8500,
  categoryId: "food",
  category: "Food",
  targetMemberId: "other",
  installmentMonths: 3,
};

test("create confirmation uses the saved date even after clearing the form", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(2026, 11, 29, 12) });
  const messages = [];
  for (const date of ["2026-12-29", "2026-12-28", "2027-01-01"]) {
    const ui = mountComposer({ ...imported, date, categoryId: "food" }, false, {
      onSave: async () => true,
      onToast: (message) => messages.push(message),
    });
    if (date === "2026-12-29") await sheetHeader(ui).onAction();
    else await bodySaveButton(ui).props.onPress();
    ui.unmount();
  }
  assert.deepEqual(messages, [
    "내역을 등록했어요.",
    "12월 28일 내역을 등록했어요.",
    "2027년 1월 1일 내역을 등록했어요.",
  ]);
});

test("duplicate opens review without saving, removes installment and photos, and saves as new", async () => {
  let saved;
  const reviewVisibility = [];
  const source = {
    ...existing,
    date: "2026-01-01",
    installmentGroupId: "group",
    installmentOrder: 2,
    installmentStatus: "prepaid",
    note: "memo (2/3)",
    photoAttachments: [{ id: "photo", uri: "remote" }],
  };
  const snapshot = JSON.stringify(source);
  const ui = mountComposer({}, false, {
    members: [
      { userId: "self", displayName: "Me" },
      { userId: "other", displayName: "Other" },
    ],
    onEntryReviewChange: (open) => reviewVisibility.push(open),
    onSave: async (...args) => {
      saved = args;
      return true;
    },
  });
  ui.handle.duplicateEntry(source);
  assert.deepEqual(reviewVisibility, [true]);
  assert.equal(saved, undefined);
  assert.equal(ui.draft.date, "2026-10-24");
  assert.equal(ui.draft.amount, "8500");
  assert.equal(ui.draft.targetMemberId, "other");
  assert.equal(ui.draft.installmentMonths, 1);
  assert.equal(ui.draft.installmentGroupId, undefined);
  assert.equal(ui.draft.installmentStatus, undefined);
  assert.equal(ui.draft.id, undefined);
  assert.equal(ui.draft.photoAttachments.length, 0);
  assert.equal(ui.draft.note, "memo");
  ui.render();
  ui.handle.discardDeletedEntry([source]);
  assert.equal(ui.resets(), 0);
  await ui.nodes.find((node) => node.props.actionLabel === "등록").props.onAction();
  assert.equal(saved[1], undefined);
  assert.deepEqual(reviewVisibility, [true, false]);
  assert.equal(JSON.stringify(source), snapshot);
});

test("duplicate requires confirmation before replacing an edit and clears edit identity", async () => {
  let saved;
  const ui = mountComposer({}, false, {
    onSave: async (...args) => {
      saved = args;
      return true;
    },
  });
  ui.handle.editEntry(existing);
  ui.render();
  ui.handle.duplicateEntry(existing);
  assert.equal(ui.alerts.length, 1);
  assert.equal(ui.writes.length, 1);
  ui.alerts[0][2][1].onPress();
  ui.render();
  await ui.nodes.find((node) => node.props.actionLabel === "등록").props.onAction();
  assert.equal(saved[1], undefined);
});

test("duplicate resolves stale members and categories and preserves ordinary notes", () => {
  const ui = mountComposer({}, false, { categories: [] });
  ui.handle.duplicateEntry({ ...existing, installmentMonths: 1, note: "reference (2/3)" });
  assert.equal(ui.draft.targetMemberId, "self");
  assert.equal(ui.draft.categoryId, "");
  assert.equal(ui.draft.note, "reference (2/3)");
  ui.render();
  assert.equal(
    ui.nodes.some((node) => node.props.actionLabel === "등록" && !node.props.actionDisabled),
    false,
  );
});

test("duplicate cannot replace input after unmount or while disabled", () => {
  const disabled = mountComposer({}, true);
  disabled.handle.duplicateEntry(existing);
  assert.equal(disabled.writes.length, 0);
  const ui = mountComposer(imported);
  ui.handle.duplicateEntry(existing);
  assert.equal(ui.writes.length, 0);
  ui.unmount();
  ui.alerts[0][2][1].onPress();
  assert.equal(ui.writes.length, 0);
});

test("failed duplicate save retains draft and rejects overlapping saves", async () => {
  let finish;
  let attempts = 0;
  const ui = mountComposer({}, false, {
    onSave: () => {
      attempts++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  });
  ui.handle.duplicateEntry(existing);
  ui.render();
  const save = ui.nodes.find((node) => node.props.actionLabel === "등록").props.onAction;
  const pending = save();
  await save();
  assert.equal(attempts, 1);
  ui.handle.duplicateEntry({ ...existing, amount: 999 });
  assert.equal(ui.draft.amount, "8500");
  finish(false);
  await pending;
  assert.equal(ui.resets(), 0);
  assert.equal(ui.draft.amount, "8500");
});

test("disabled composer keeps populated details visible and rejects saving", async () => {
  const ui = mountComposer({ note: "Memo" }, false, { disabled: true });
  const inputs = ui.nodes.filter((node) => node.type === "TextInput");
  assert.equal(inputs.length, 3);
  assert.equal(
    inputs.every((node) => node.props.editable === false),
    true,
  );
  const header = ui.nodes.find((node) => node.props.actionLabel === "등록");
  assert.equal(header.props.actionDisabled, true);
  await header.props.onAction();
  assert.equal(ui.saves(), 0);
});

test("unchanged edits close without confirmation while changed edits ask until reverted", () => {
  let closed = 0;
  const ui = mountComposer({}, false, { sheet: { visible: true, onClose: () => closed++ } });
  ui.handle.editEntry(existing);
  ui.render();
  assert.equal(ui.nodes[0].props.isNewEntry, false);
  ui.nodes[0].props.onClose();
  assert.equal(closed, 1);
  assert.equal(ui.alerts.length, 0);
  ui.render();
  ui.handle.editEntry(existing);
  ui.render();
  ui.draft.content = "Changed";
  ui.render();
  ui.nodes[0].props.onClose();
  assert.equal(closed, 1);
  assert.equal(ui.alerts.length, 1);
  ui.alerts[0][2].find((button) => button.style === "cancel").onPress();
  ui.draft.content = existing.content;
  ui.render();
  ui.nodes[0].props.onClose();
  assert.equal(closed, 2);
  assert.equal(ui.alerts.length, 1);
});

test("closing an unchanged edit clears its identity so plus opens a new draft and saves as new", async () => {
  let saved;
  const sheet = {
    visible: true,
    onClose() {
      sheet.visible = false;
    },
  };
  const ui = mountComposer({}, false, {
    sheet,
    onSave: async (...args) => {
      saved = args;
      return true;
    },
  });
  ui.handle.editEntry(existing);
  ui.render();
  ui.nodes[0].props.onClose();
  ui.render();
  assert.equal(ui.alerts.length, 0);
  assert.equal(ui.resets(), 1);
  assert.equal(ui.handle.isBusy(), false);
  sheet.visible = true;
  ui.render();
  assert.equal(ui.nodes[0].props.isNewEntry, true);
  assert.equal(ui.nodes[0].props.header.props.actionLabel, "등록");
  assert.equal(ui.draft.amount, "");
  assert.equal(ui.draft.content, "");
  assert.equal(ui.draft.note, "");
  assert.equal(ui.draft.categoryId, "");
  assert.equal(ui.draft.date, "2026-10-24");
  ui.draft.amount = "1000";
  ui.draft.content = "New entry";
  ui.draft.categoryId = "food";
  ui.render();
  await ui.nodes[0].props.header.props.onAction();
  assert.equal(saved[1], undefined);
});

test("editing preserves the original identity and member and saves as an update", async () => {
  let saved;
  const composer = mountComposer({}, false, {
    onSave: async (...args) => {
      saved = args;
      return true;
    },
  });
  composer.handle.editEntry(existing);
  assert.equal(composer.writes[0].targetMemberId, "other");
  assert.equal(composer.writes[0].installmentMonths, 3);
  assert.equal(saved, undefined);
  composer.render();
  assert.equal(detailsButton(composer).props.accessibilityState.expanded, true);
  assert.equal(bodySaveButton(composer), undefined);
  assert.equal(sheetHeader(composer).actionLabel, "저장");
  await sheetHeader(composer).onAction();
  assert.equal(saved[1].id, existing.id);
  assert.equal(saved[0].date, existing.date);
});

test("canceling editing never saves and returns to new entry mode", () => {
  const changes = [];
  const composer = mountComposer({}, false, {
    onEntryReviewChange: (editing) => changes.push(editing),
  });
  composer.handle.editEntry(existing);
  composer.draft.note = "changed memo";
  composer.render();
  composer.nodes[0].props.onClose();
  composer.render();
  assert.equal(composer.alerts.length, 1);
  assert.equal(composer.resets(), 0);
  composer.alerts
    .at(-1)[2]
    .find((button) => button.style === "destructive")
    .onPress();
  composer.render();
  assert.deepEqual(changes, [true, false]);
  assert.equal(composer.saves(), 0);
  assert.equal(composer.resets(), 1);
  assert.equal(composer.draft.amount, "");
  assert.equal(composer.draft.content, "");
  assert.equal(
    composer.nodes.some((node) => node.type === "Modal"),
    false,
  );
  assert.equal(composer.nodes.find((node) => node.props.onChangeText).props.value, "");
  assert.equal(composer.handle.isBusy(), false);
});

test("discarding a new imported draft clears input without saving", () => {
  const composer = mountComposer();
  composer.handle.importDraft(imported);
  composer.render();
  composer.nodes[0].props.onClose();
  composer.render();
  composer.alerts
    .at(-1)[2]
    .find((button) => button.style === "destructive")
    .onPress();
  composer.render();
  assert.equal(composer.resets(), 1);
  assert.equal(composer.saves(), 0);
  assert.equal(composer.handle.isBusy(), false);
  assert.equal(composer.draft.amount, "");
  assert.equal(composer.draft.content, "");
});

for (const dismiss of ["continue", "systemBack"])
  test(`dismiss discard confirmation via ${dismiss} preserves editing and input`, () => {
    const changes = [];
    const composer = mountComposer({}, false, {
      onEntryReviewChange: (value) => changes.push(value),
    });
    composer.handle.editEntry(existing);
    composer.draft.note = "changed memo";
    composer.render();
    const before = composer.draft;
    composer.nodes[0].props.onClose();
    composer.render();
    if (dismiss === "continue")
      composer.alerts
        .at(-1)[2]
        .find((button) => button.style === "cancel")
        .onPress();
    else composer.alerts.at(-1)[3].onDismiss();
    composer.render();
    assert.equal(
      composer.nodes.some((node) => node.type === "Modal"),
      false,
    );
    assert.equal(composer.draft, before);
    assert.equal(composer.resets(), 0);
    assert.equal(composer.saves(), 0);
    assert.deepEqual(changes, [true]);
  });

test("discard confirmation prevents duplicate alerts and ignores confirmation after unmount", () => {
  const composer = mountComposer();
  composer.handle.importDraft(imported);
  composer.render();
  const cancel = composer.nodes[0];
  cancel.props.onClose();
  cancel.props.onClose();
  assert.equal(composer.alerts.length, 1);
  composer.alerts
    .at(-1)[2]
    .find((button) => button.style === "cancel")
    .onPress();
  cancel.props.onClose();
  assert.equal(composer.alerts.length, 2);
  composer.unmount();
  composer.alerts
    .at(-1)[2]
    .find((button) => button.style === "destructive")
    .onPress();
  assert.equal(composer.resets(), 0);
});

test("saving blocks input cancellation even when its handler is called", async () => {
  let finish;
  const pending = new Promise((resolve) => {
    finish = resolve;
  });
  const composer = mountComposer({}, false, { onSave: () => pending });
  composer.handle.editEntry(existing);
  composer.render();
  const saving = composer.nodes.find((node) => node.props.actionLabel === "저장").props.onAction();
  composer.render();
  const cancel = composer.nodes[0];
  assert.equal(composer.nodes.find((node) => node.props.actionLabel).props.saving, true);
  cancel.props.onClose();
  composer.render();
  assert.equal(composer.alerts.length, 0);
  assert.equal(
    composer.nodes.some((node) => node.type === "Modal"),
    false,
  );
  assert.equal(composer.resets(), 0);
  finish(false);
  await saving;
  composer.render();
  assert.equal(composer.nodes[0].props.saving, false);
});

test("failed update retains the editing target and pending fields", async () => {
  const changes = [];
  const composer = mountComposer({}, false, {
    onSave: async () => false,
    onEntryReviewChange: (editing) => changes.push(editing),
  });
  composer.handle.editEntry(existing);
  composer.render();
  await composer.nodes.find((node) => node.props.actionLabel === "저장").props.onAction();
  composer.render();
  assert.ok(composer.nodes.find((node) => node.props.actionLabel === "저장"));
  assert.deepEqual(changes, [true]);
});

test("deleting the entry being edited clears editing without saving", () => {
  const changes = [];
  const composer = mountComposer({}, false, {
    onEntryReviewChange: (editing) => changes.push(editing),
  });
  composer.handle.editEntry(existing);
  composer.render();
  composer.handle.discardDeletedEntry([existing]);
  assert.deepEqual(changes, [true, false]);
  assert.equal(composer.saves(), 0);
});

test("opening an existing entry requires confirmation before replacing unfinished input", () => {
  const composer = mountComposer({ amount: "1000" });
  composer.handle.editEntry(existing);
  assert.equal(composer.writes.length, 0);
  composer.alerts[0][2][1].onPress();
  assert.equal(composer.writes[0].amount, "8500");
});

test("clipboard fills pending fields and advances to category without saving", () => {
  const composer = mountComposer();
  composer.handle.importDraft(imported);
  assert.equal(composer.writes[0].date, imported.date);
  assert.equal(composer.writes[0].amount, imported.amount);
  assert.equal(composer.writes[0].targetMemberId, "self");
  composer.render();
  assert.equal(composer.nodes.filter((node) => node.type === "TextInput").length, 3);
  assert.equal(composer.saves(), 0);
});

test("unfinished input is preserved until replacement is explicitly chosen", () => {
  const composer = mountComposer({ amount: "1000" });
  assert.equal(composer.handle.isBusy(), true);
  composer.handle.importDraft(imported);
  assert.equal(composer.writes.length, 0);
  const actions = composer.alerts[0][2];
  assert.equal(actions[0].style, "cancel");
  actions[1].onPress();
  assert.equal(composer.writes.length, 1);
});

test("replacement cannot write into an unmounted book composer", () => {
  const composer = mountComposer({ note: "Keep me" });
  composer.handle.importDraft(imported);
  composer.unmount();
  composer.alerts[0][2][1].onPress();
  assert.equal(composer.writes.length, 0);
});

test("read-only composer rejects clipboard import", () => {
  const composer = mountComposer({}, true);
  composer.handle.importDraft(imported);
  assert.equal(composer.writes.length, 0);
  assert.equal(composer.alerts.length, 0);
});

test("manual input dismisses a pending clipboard suggestion without importing it", () => {
  let dismissed = 0;
  const composer = mountComposer({ amount: "1" }, false, {
    clipboardDraft: imported,
    onDismissClipboard: () => {
      dismissed++;
    },
  });
  assert.equal(dismissed, 0);
  composer.nodes.find((node) => node.props.onChangeText).props.onChangeText("12");
  assert.equal(dismissed, 1);
  assert.equal(composer.writes.length, 0);
});

test("empty input keeps the clipboard suggestion available", () => {
  let dismissed = 0;
  mountComposer({}, false, {
    clipboardDraft: imported,
    onDismissClipboard: () => {
      dismissed++;
    },
  });
  assert.equal(dismissed, 0);
});

for (const saved of [false, true])
  test(`sheet completes only after a successful save (${saved})`, async () => {
    let completed = 0;
    const ui = mountComposer({}, false, {
      sheet: { visible: true, onClose() {} },
      onSave: async () => saved,
      onComplete: () => completed++,
    });
    ui.handle.editEntry(existing);
    ui.render();
    await ui.nodes[0].props.header.props.onAction();
    assert.equal(completed, saved ? 1 : 0);
    assert.equal(ui.handle.isSaving(), false);
  });

test("a recent asset appears once before categories while extra details stay collapsed", () => {
  const ui = mountComposer({ assetLink: { cashAssetId: "cash" }, installmentMonths: 1 }, false, {
    recentCashAssetId: "cash",
  });
  const shortcut = () => ui.nodes.filter((node) => node.props.cashShortcut && node.props.options);
  assert.equal(shortcut().length, 1);
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
  detailsButton(ui).props.onPress();
  ui.render();
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, true);
  assert.equal(shortcut().length, 1);
  ui.nodes[0].props.onClose();
  ui.render();
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
  assert.equal(ui.alerts.length, 0);
  ui.draft.installmentMonths = 3;
  ui.render();
  assert.equal(shortcut().length, 0);
});

test("unverified recent assets block both saves until confirmed or explicitly unlinked", async () => {
  const options = { loading: true, error: false, portfolio: { assets: [] }, retry() {} };
  const ui = mountComposer(
    {
      type: "expense",
      amount: "1500",
      content: "빵",
      categoryId: "food",
      installmentMonths: 1,
      assetLink: { cashAssetId: "cash", requestId: "new" },
    },
    false,
    { recentCashAssetId: "cash", assetOptions: options },
  );
  const verifyBlocked = async () => {
    ui.render();
    assert.equal(sheetHeader(ui).actionDisabled, true);
    assert.equal(bodySaveButton(ui).props.disabled, true);
    await sheetHeader(ui).onAction();
    await bodySaveButton(ui).props.onPress();
    assert.equal(ui.saves(), 0);
  };
  await verifyBlocked();
  options.loading = false;
  options.error = true;
  await verifyBlocked();
  options.error = false;
  await verifyBlocked();
  const cash = { id: "cash", kind: "cash", deleted_on: "2026-12-13" };
  options.portfolio.assets.push(cash);
  await verifyBlocked();
  cash.deleted_on = null;
  ui.render();
  assert.equal(sheetHeader(ui).actionDisabled, false);
  assert.equal(bodySaveButton(ui).props.disabled, false);
  options.error = true;
  ui.draft.assetLink = undefined;
  ui.render();
  assert.equal(sheetHeader(ui).actionDisabled, false);
  assert.equal(bodySaveButton(ui).props.disabled, false);
});

test("memo-only drafts and edits show the memo without expanding additional details", () => {
  const note = "가족 모임";
  const draft = mountComposer({ note });
  assert.equal(draft.nodes[0].props.requiresCloseConfirmation, true);
  const edit = mountComposer();
  edit.handle.editEntry({ ...existing, targetMemberId: "self", installmentMonths: 1, note });
  edit.render();
  for (const ui of [draft, edit]) {
    assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
    assert.equal(
      ui.nodes.find((node) => node.props.accessibilityLabel === "메모").props.value,
      note,
    );
  }
});

test("a linked account opens details and folding them preserves both account and memo", async () => {
  const assetLink = { cashAssetId: "cash", requestId: "test" };
  let saved;
  const ui = mountComposer({ ...imported, categoryId: "food", assetLink }, false, {
    onSave: async (draft) => {
      saved = draft;
      return false;
    },
  });
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, true);
  ui.draft.note = "가족 모임";
  detailsButton(ui).props.onPress();
  ui.render();
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
  await ui.nodes[0].props.header.props.onAction();
  ui.render();
  assert.equal(saved.assetLink, assetLink);
  assert.equal(saved.note, "가족 모임");
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
  detailsButton(ui).props.onPress();
  ui.render();
  assert.equal(
    ui.nodes.find((node) => node.props.accessibilityLabel === "메모").props.value,
    saved.note,
  );
});

test("failed membership checks protect linked drafts without blocking plain self entries", async () => {
  const plain = { ...imported, categoryId: "food", targetMemberId: "self" };
  const props = { members: [], membersFailed: true };
  const normal = mountComposer(plain, false, props);
  assert.equal(sheetHeader(normal).actionDisabled, false);
  for (const data of [{ assetLink: { cashAssetId: "cash" } }, { targetMemberId: "other" }]) {
    const ui = mountComposer({ ...plain, ...data }, false, props);
    assert.equal(sheetHeader(ui).actionDisabled, true);
    assert.equal(bodySaveButton(ui).props.disabled, true);
    await bodySaveButton(ui).props.onPress();
    await sheetHeader(ui).onAction();
    assert.equal(ui.saves(), 0);
    const form = ui.nodes.find((node) => node.type?.name === "EntryComposerForm");
    assert.equal(form.props.detailsRequired, true);
  }
});

test("a local storage failure blocks both save paths before any write", async () => {
  const ui = mountComposer({ ...imported, categoryId: "food" }, false, {
    storage: {
      persistEntryComposerDraft() {
        throw new Error("storage full");
      },
    },
  });
  await bodySaveButton(ui).props.onPress();
  await sheetHeader(ui).onAction();
  assert.equal(ui.saves(), 0);
  assert.equal(ui.resets(), 0);
  assert.equal(ui.draft.content, imported.content);
  assert.equal(ui.handle.isSaving(), false);
});

test("a late button press cannot save the previous entry after a successful continue", async () => {
  const saved = [];
  const ui = mountComposer({ ...imported, categoryId: "food" }, false, {
    onSave: async (draft) => {
      saved.push(draft);
      return true;
    },
  });
  const header = sheetHeader(ui).onAction;
  const next = bodySaveButton(ui).props.onPress;
  await next();
  await header();
  ui.render();
  await next();
  assert.equal(saved.length, 1);
  assert.equal(ui.draft.amount, "");
});

test("a new record cannot be saved for a member who left while the draft was offline", async () => {
  const ui = mountComposer({ ...imported, categoryId: "food", targetMemberId: "other" }, false, {
    targetMemberMissing: true,
  });
  assert.equal(sheetHeader(ui).actionDisabled, true);
  assert.equal(bodySaveButton(ui).props.disabled, true);
  await bodySaveButton(ui).props.onPress();
  assert.equal(ui.saves(), 0);
  assert.equal(ui.draft.targetMemberId, "other");
});

test("the sheet header still saves and closes while the secondary action shares validation", async () => {
  const saved = [];
  let completed = 0;
  const selectedDate = "2026-10-24";
  const ui = mountComposer({}, false, {
    selectedDate,
    onSave: async (draft) => {
      saved.push(draft);
      return true;
    },
    onComplete: () => completed++,
  });
  assert.equal(sheetHeader(ui).actionLabel, "등록");
  assert.equal(sheetHeader(ui).actionDisabled, true);
  await sheetHeader(ui).onAction();
  assert.equal(saved.length, 0);
  assert.equal(completed, 0);
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
  assert.equal(bodySaveButton(ui).props.disabled, true);
  await bodySaveButton(ui).props.onPress();
  assert.equal(saved.length, 0);
  ui.handle.importDraft({ ...imported, categoryId: "food", note: "memo", type: "income" });
  ui.render();
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
  assert.equal(
    ui.nodes.find((node) => node.props.accessibilityLabel === "메모").props.value,
    "memo",
  );
  assert.equal(bodySaveButton(ui).props.disabled, false);
  assert.equal(sheetHeader(ui).actionDisabled, false);
  await sheetHeader(ui).onAction();
  ui.render();
  assert.equal(saved.length, 1);
  assert.equal(saved[0].date, imported.date);
  assert.equal(saved[0].note, "memo");
  assert.equal(completed, 1);
  assert.equal(ui.draft.date, selectedDate);
  assert.equal(ui.draft.amount, "");
  assert.equal(ui.draft.content, "");
  assert.equal(ui.draft.categoryId, "");
  assert.equal(ui.draft.note, "");
  assert.equal(detailsButton(ui).props.accessibilityState.expanded, false);
  assert.equal(sheetHeader(ui).actionDisabled, true);
});

test("save and continue keeps the selected date and type but starts a fresh self entry", async () => {
  const saved = [];
  let closed = 0;
  const ui = mountComposer(
    {
      ...imported,
      type: "income",
      categoryId: "salary",
      category: "Salary",
      targetMemberId: "other",
      installmentMonths: 3,
      note: "old",
      photoAttachments: [{ uri: "photo" }],
    },
    false,
    {
      selectedDate: "2026-10-24",
      onSave: async (draft) => {
        saved.push(draft);
        return true;
      },
      onComplete: () => closed++,
      sheet: { visible: true, onClose: () => closed++ },
    },
  );
  await bodySaveButton(ui).props.onPress();
  ui.render();
  assert.equal(saved.length, 1);
  assert.ok(saved[0].requestId);
  assert.ok(saved[0].photoAttachments[0].uploadId);
  assert.equal(closed, 0);
  assert.equal(ui.draft.targetMemberId, "self");
  assert.equal(ui.draft.date, imported.date);
  assert.equal(ui.draft.type, "income");
  assert.equal(ui.draft.requestId, undefined);
  assert.equal(ui.draft.installmentMonths, 1);
  assert.equal(ui.draft.photoAttachments.length, 0);
  for (const key of ["amount", "content", "category", "categoryId", "note"]) {
    assert.equal(ui.draft[key], "");
  }
  assert.equal(ui.nodes[0].props.requiresCloseConfirmation, false);
  assert.equal(bodySaveButton(ui).props.disabled, true);
  Object.assign(ui.draft, { amount: "13500", categoryId: "salary", content: "Second" });
  ui.render();
  assert.equal(ui.nodes[0].props.requiresCloseConfirmation, true);
  await sheetHeader(ui).onAction();
  assert.equal(closed, 1);
  assert.equal(saved.length, 2);
  assert.equal(saved[1].date, saved[0].date);
  assert.notEqual(saved[1].requestId, saved[0].requestId);
  assert.equal(ui.draft.date, "2026-10-24");
  assert.equal(ui.draft.type, "expense");
});

test("continue after clipboard entry scrolls back to amount and a blank follow-up closes without a discard prompt", async () => {
  const focus = [];
  let closed = 0;
  const ui = mountComposer({}, false, {
    onSave: async () => true,
    sheet: { visible: true, onClose: () => closed++ },
  });
  const form = ui.nodes.find((node) => node.props.contentInputRef);
  form.props.inputRef.current = { focus: () => focus.push("amount"), blur() {} };
  form.props.contentInputRef.current = { focus: () => focus.push("content"), blur() {} };
  ui.nodes[0].props.scrollRef.current = { scrollTo: ({ y }) => focus.push(y) };
  ui.handle.importDraft({ ...imported, categoryId: "food" });
  ui.render();
  ui.flushEffects();
  ui.nodes[0].props.onShow(false);
  assert.deepEqual(focus, ["content"]);
  await bodySaveButton(ui).props.onPress();
  ui.render();
  ui.flushEffects();
  assert.deepEqual(focus, ["content", 0, "amount"]);
  ui.nodes[0].props.onClose();
  assert.equal(ui.alerts.length, 0);
  assert.equal(closed, 1);
  assert.equal(ui.draft.date, "2026-10-24");
});

test("continue and header share an in-flight lock and a failed request keeps the same upload and request IDs", async () => {
  let resolve;
  const calls = [];
  const ui = mountComposer(
    { ...imported, categoryId: "food", photoAttachments: [{ uri: "photo" }] },
    false,
    {
      onSave: (draft) => {
        calls.push(draft);
        return new Promise((done) => {
          resolve = done;
        });
      },
    },
  );
  const saving = bodySaveButton(ui).props.onPress();
  await bodySaveButton(ui).props.onPress();
  await sheetHeader(ui).onAction();
  ui.nodes[0].props.onClose();
  assert.equal(ui.alerts.length, 0);
  assert.equal(calls.length, 1);
  ui.render();
  assert.equal(bodySaveButton(ui).props.disabled, true);
  resolve(false);
  await saving;
  ui.render();
  assert.equal(ui.resets(), 0);
  assert.equal(ui.draft.content, imported.content);
  assert.ok(ui.draft.requestId);
  assert.ok(ui.draft.photoAttachments[0].uploadId);
  const retry = bodySaveButton(ui).props.onPress();
  resolve(true);
  await retry;
  assert.equal(calls.length, 2);
  assert.equal(calls[1].requestId, calls[0].requestId);
  assert.equal(calls[1].photoAttachments[0].uploadId, calls[0].photoAttachments[0].uploadId);
  assert.equal(ui.resets(), 1);
});

test("the sheet header blocks duplicate saves and keeps the draft open for retry on failure", async () => {
  let attempts = 0,
    completed = 0,
    finish;
  const ui = mountComposer({ ...imported, categoryId: "food" }, false, {
    onSave: () => {
      attempts++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
    onComplete: () => completed++,
  });
  const pending = sheetHeader(ui).onAction();
  await sheetHeader(ui).onAction();
  assert.equal(attempts, 1);
  ui.render();
  assert.equal(sheetHeader(ui).actionDisabled, true);
  assert.equal(sheetHeader(ui).saving, true);
  finish(false);
  await pending;
  ui.render();
  assert.equal(completed, 0);
  assert.equal(ui.resets(), 0);
  assert.equal(ui.draft.content, imported.content);
  assert.equal(sheetHeader(ui).actionDisabled, false);
  const retry = sheetHeader(ui).onAction();
  finish(true);
  await retry;
  assert.equal(attempts, 2);
  assert.equal(completed, 1);
  assert.equal(ui.resets(), 1);
});

test("queued input focus waits for the native layout and does not reopen a closed sheet", () => {
  let frame;
  let focused = 0;
  const ui = mountComposer({}, false, {
    requestFrame: (callback) => {
      frame = callback;
      return 1;
    },
    cancelFrame: () => {
      frame = undefined;
    },
  });
  const amount = ui.nodes.find((node) => node.props.inputRef).props.inputRef;
  amount.current = { focus: () => focused++, blur() {} };
  ui.nodes[0].props.onShow(false);
  assert.equal(focused, 0);
  ui.nodes[0].props.onClose();
  frame();
  assert.equal(focused, 0);
  ui.render();
  ui.nodes[0].props.onShow(false);
  ui.unmount();
  assert.equal(frame, undefined);
});

test("native sheet focuses the amount after presentation and respects the input lock", () => {
  for (const disabled of [false, true]) {
    const ui = mountComposer({}, disabled, { sheet: { visible: true, onClose() {} } });
    assert.equal(ui.nodes[0].props.requiresCloseConfirmation, false);
    let focused = 0;
    const form = ui.nodes.find((node) => node.props.inputRef);
    form.props.inputRef.current = {
      focus() {
        focused++;
      },
    };
    ui.nodes[0].props.onShow();
    assert.equal(focused, disabled ? 0 : 1);
    ui.unmount();
  }
});

test("clipboard import focuses content after the sheet is presented and a later normal open focuses amount", () => {
  const sheet = { visible: true, onClose() {} };
  const ui = mountComposer({}, false, { sheet });
  let amountFocus = 0,
    contentFocus = 0;
  const form = ui.nodes.find((node) => node.props.contentInputRef);
  form.props.inputRef.current = {
    focus() {
      amountFocus++;
    },
    blur() {},
  };
  form.props.contentInputRef.current = {
    focus() {
      contentFocus++;
    },
    blur() {},
  };
  ui.handle.importDraft(imported);
  ui.render();
  assert.equal(contentFocus, 0);
  ui.nodes[0].props.onShow();
  assert.equal(contentFocus, 1);
  assert.equal(amountFocus, 0);
  sheet.visible = false;
  ui.render();
  ui.flushEffects();
  sheet.visible = true;
  ui.render();
  ui.nodes[0].props.onShow();
  assert.equal(amountFocus, 1);
  ui.unmount();
});

test("importing into an open sheet focuses content only after replacement is accepted", () => {
  const ui = mountComposer({ amount: "500", content: "Original" });
  let contentFocus = 0;
  ui.nodes.find((node) => node.props.contentInputRef).props.contentInputRef.current = {
    focus() {
      contentFocus++;
    },
    blur() {},
  };
  ui.nodes[0].props.onShow();
  ui.handle.importDraft(imported);
  assert.equal(contentFocus, 0);
  ui.alerts[0][2].find((button) => button.style === "cancel").onPress?.();
  assert.equal(contentFocus, 0);
  ui.handle.importDraft(imported);
  ui.alerts[1][2].find((button) => button.style === "destructive").onPress();
  assert.equal(contentFocus, 1);
  assert.equal(ui.draft.content, imported.content);
  ui.unmount();
});

test("gesture dismissal waits for discard confirmation, preserves cancelled input, and clears focus when confirmed", () => {
  let focused = 0,
    blurred = 0,
    closed = 0;
  const sheet = {
    visible: true,
    onClose() {
      closed++;
      sheet.visible = false;
    },
  };
  const ui = mountComposer(imported, false, { sheet });
  const input = ui.nodes.find((node) => node.props.inputRef).props.inputRef;
  input.current = {
    focus() {
      focused++;
    },
    blur() {
      blurred++;
    },
  };
  const lateShow = ui.nodes[0].props.onShow;
  lateShow();
  assert.equal(focused, 1);
  ui.nodes[0].props.onClose();
  assert.equal(closed, 0);
  assert.equal(blurred, 0);
  ui.alerts[0][2].find((button) => button.style === "cancel").onPress();
  assert.equal(ui.draft.amount, "8500");
  ui.nodes[0].props.onClose();
  ui.alerts[1][2].find((button) => button.style === "destructive").onPress();
  assert.equal(blurred, 1);
  assert.equal(closed, 1);
  lateShow();
  assert.equal(focused, 1);
  ui.render();
  ui.flushEffects();
  lateShow();
  assert.equal(focused, 1);
  assert.equal(ui.draft.amount, "");
  sheet.visible = true;
  ui.render();
  ui.flushEffects();
  assert.equal(focused, 1);
  ui.nodes[0].props.onShow();
  assert.equal(focused, 2);
  assert.equal(ui.resets(), 1);
  ui.unmount();
});

test("sheet content does not render a clipboard detection preview", () => {
  const ui = mountComposer({}, false, {
    sheet: { visible: true, onClose() {} },
    clipboardDraft: imported,
    onApplyClipboard() {},
    onDismissClipboard() {},
  });
  assert.equal(
    ui.nodes.some((node) => node.props.draft === imported && node.props.onApply),
    false,
  );
  ui.unmount();
});

test("external visibility changes preserve the editing draft for sheet handoffs", () => {
  const sheet = { visible: false, onClose() {} };
  const ui = mountComposer({}, false, { sheet });
  ui.handle.editEntry(existing);
  sheet.visible = true;
  ui.render();
  assert.equal(ui.nodes[0].props.visible, true);
  assert.equal(ui.draft.amount, "8500");
  sheet.visible = false;
  ui.render();
  assert.equal(ui.nodes[0].props.visible, false);
  assert.equal(ui.handle.isBusy(), true);
  sheet.visible = true;
  ui.render();
  assert.equal(ui.draft.amount, "8500");
  assert.equal(ui.nodes[0].props.header.props.actionLabel, "저장");
  assert.equal(ui.resets(), 0);
});

test("header close dismisses an empty draft immediately but asks before discarding entered values", () => {
  let closed = 0;
  const sheet = { visible: true, onClose: () => closed++ };
  const empty = mountComposer({}, false, { sheet });
  empty.nodes[0].props.header.props.onClose();
  assert.equal(closed, 1);
  assert.equal(empty.alerts.length, 0);
  const ui = mountComposer(imported, false, { sheet });
  assert.equal(ui.nodes[0].props.requiresCloseConfirmation, true);
  const original = ui.draft;
  const close = () => ui.nodes[0].props.header.props.onClose();
  close();
  close();
  assert.equal(closed, 1);
  assert.equal(ui.alerts.length, 1);
  ui.alerts[0][2].find((button) => button.style === "cancel").onPress();
  ui.render();
  assert.equal(ui.draft, original);
  assert.equal(ui.resets(), 0);
  close();
  const discard = ui.alerts[1][2].find((button) => button.style === "destructive");
  discard.onPress();
  discard.onPress();
  ui.render();
  assert.equal(ui.resets(), 1);
  assert.equal(ui.draft.amount, "");
  assert.equal(ui.saves(), 0);
  assert.equal(closed, 2);
});

test("header close can discard unavailable input but cannot dismiss during save or after unmount", async () => {
  let closed = 0,
    finish;
  const sheet = { visible: true, onClose: () => closed++ };
  const unavailable = mountComposer(imported, true, { sheet });
  unavailable.nodes[0].props.header.props.onClose();
  unavailable.alerts[0][2].find((button) => button.style === "destructive").onPress();
  assert.equal(closed, 1);
  assert.equal(unavailable.resets(), 1);
  const ui = mountComposer({}, false, {
    sheet,
    onSave: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  });
  ui.handle.editEntry(existing);
  ui.render();
  ui.draft.content = "Changed";
  ui.render();
  const saving = ui.nodes[0].props.header.props.onAction();
  ui.nodes[0].props.header.props.onClose();
  assert.equal(ui.alerts.length, 0);
  assert.equal(closed, 1);
  finish(false);
  await saving;
  ui.render();
  ui.nodes[0].props.header.props.onClose();
  const discard = ui.alerts[0][2].find((button) => button.style === "destructive");
  ui.unmount();
  discard.onPress();
  assert.equal(ui.resets(), 0);
  assert.equal(closed, 1);
});

test("a variable favorite uses the typed amount or focuses an empty amount without saving", () => {
  const date = "2026-11-12";
  for (const amount of ["", "17800"]) {
    const ui = mountComposer({ date, amount }, false, { bookId: "book" });
    const form = ui.nodes.find((node) => node.type?.name === "EntryComposerForm");
    ui.nodes[0].props.onShow();
    let focuses = 0;
    form.props.inputRef.current = { focus: () => focuses++ };
    const picker = form.props.frequentEntriesControl.props;
    assert.equal(picker.hasDraftAmount, Boolean(amount));
    picker.onSelect(existing, true);
    assert.equal(ui.alerts.length, 0);
    assert.equal(ui.draft.amount, amount);
    assert.equal(ui.draft.date, date);
    assert.equal(ui.draft.content, existing.content);
    assert.equal(ui.draft.categoryId, "food");
    assert.equal(ui.draft.installmentMonths, 1);
    assert.equal(focuses, amount ? 0 : 1);
    assert.equal(ui.saves(), 0);
    ui.render();
    assert.equal(ui.nodes[0].props.header.props.actionDisabled, !amount);
  }
});

test("a variable favorite still protects other pending input and keeps the amount on approval", () => {
  const ui = mountComposer({ amount: "3800", note: "Keep me" }, false, { bookId: "book" });
  const form = ui.nodes.find((node) => node.type?.name === "EntryComposerForm");
  form.props.frequentEntriesControl.props.onSelect(existing, true);
  assert.equal(ui.writes.length, 0);
  assert.equal(ui.draft.note, "Keep me");
  ui.alerts[0][2].find((action) => action.style === "destructive").onPress();
  assert.equal(ui.draft.amount, "3800");
  assert.equal(ui.draft.content, existing.content);
  assert.equal(ui.saves(), 0);
});

test("a favorite keeps a date-only selection but asks before replacing other draft choices", () => {
  const date = "2026-11-12";
  for (const selection of [
    {},
    { targetMemberId: "other" },
    { installmentMonths: 3 },
    { type: "income" },
  ]) {
    const ui = mountComposer({ date, ...selection }, false, { bookId: "book" });
    const form = ui.nodes.find((node) => node.type?.name === "EntryComposerForm");
    const before = ui.draft;
    form.props.frequentEntriesControl.props.onSelect(existing);
    if (Object.keys(selection).length) {
      assert.equal(ui.alerts.length, 1);
      assert.equal(ui.draft, before);
      ui.alerts[0][2].find((action) => action.style === "destructive").onPress();
    } else {
      assert.equal(ui.alerts.length, 0);
    }
    assert.equal(ui.draft.date, date);
    assert.equal(ui.draft.content, existing.content);
  }
});

test("clipboard import waits before replacing a date-only draft", () => {
  const ui = mountComposer({ date: "2026-11-12" });
  ui.handle.importDraft(imported);
  assert.equal(ui.alerts.length, 1);
  assert.equal(ui.writes.length, 0);
  for (const date of ["2026-10-24", imported.date]) {
    const unchanged = mountComposer({ date });
    unchanged.handle.importDraft(imported);
    assert.equal(unchanged.alerts.length, 0);
    assert.equal(unchanged.draft.content, imported.content);
  }
});

test("favorite selection preserves the composer date and waits before replacing entered values", () => {
  const ui = mountComposer({ date: "2026-11-12", content: "Pending" }, false, { bookId: "book" });
  const form = ui.nodes.find((node) => node.type?.name === "EntryComposerForm");
  form.props.frequentEntriesControl.props.onSelect(existing);
  assert.equal(ui.draft.content, "Pending");
  assert.equal(ui.alerts.length, 1);
  ui.alerts[0][2][1].onPress();
  assert.equal(ui.draft.date, "2026-11-12");
  assert.equal(ui.draft.content, existing.content);
  assert.equal(ui.saves(), 0);
});
