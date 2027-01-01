const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, entry, hooks, currencyMock } = require("./annualReportHelpers.cjs");

function setup() {
  const values = new Map();
  const storage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  };
  const load = modules({ "array-move": require("array-move") });
  return { storage, values, ...load("src/lib/frequentEntries.ts") };
}

test("favorites persist a snapshot without photos, asset links or installment state and isolate user/book scopes", () => {
  const api = setup();
  const original = entry("meal", {
    installmentGroupId: "group",
    installmentMonths: 3,
    note: "memo (2/3)",
    photoAttachments: [{ uri: "private" }],
    assetLink: { cashAssetId: "private" },
  });
  const before = JSON.stringify(original);
  assert.equal(api.addFrequentEntry(api.storage, "user", "book", original), true);
  assert.equal(api.addFrequentEntry(api.storage, "user", "book", original), false);
  const [saved] = api.readFrequentEntries(api.storage, "user", "book");
  assert.equal(saved.note, "memo");
  for (const key of [
    "photoAttachments",
    "assetLink",
    "installmentMonths",
    "installmentGroupId",
    "date",
  ])
    assert.equal(saved[key], undefined);
  assert.equal(JSON.stringify(original), before);
  assert.equal(api.readFrequentEntries(api.storage, "other", "book").length, 0);
  assert.equal(api.readFrequentEntries(api.storage, "user", "other").length, 0);
  original.content = "changed";
  assert.equal(api.readFrequentEntries(api.storage, "user", "book")[0].content, "테스트");
  api.removeFrequentEntry(api.storage, "user", "book", "meal");
  assert.equal(api.readFrequentEntries(api.storage, "user", "book").length, 0);
});

test("favorites resolve current categories and members and use the selected date when loaded", () => {
  const api = setup();
  const load = modules();
  const { createDuplicateEntryDraft } = load("src/utils/duplicateLedgerEntry.ts");
  const { expense } = load("src/constants/categories.ts").CATEGORY_OPTIONS;
  const [category] = expense;
  const meal = entry("meal", { categoryId: category.id, category: category.label });
  api.addFrequentEntry(api.storage, "user", "book", meal);
  const [saved] = api.readFrequentEntries(api.storage, "user", "book");
  const members = [{ userId: "user", displayName: "Me" }];
  const date = "2026-11-09";
  const restored = createDuplicateEntryDraft(saved, date, "user", members, expense);
  assert.equal(restored.categoryId, category.id);
  assert.equal(restored.category, category.label);
  const draft = createDuplicateEntryDraft(saved, date, "user", members, []);
  assert.equal(draft.date, "2026-11-09");
  assert.equal(draft.targetMemberId, "user");
  assert.equal(draft.categoryId, "");
  assert.equal(draft.photoAttachments.length, 0);
  assert.equal(draft.assetLink, undefined);
});

function mountPicker() {
  const api = setup();
  const state = hooks();
  const jsx = (type, props) => ({ type, props });
  const selected = [];
  const messages = [];
  const dialogs = [];
  const load = modules({
    "array-move": require("array-move"),
    react: { ...state.react, useLayoutEffect: state.react.useEffect },
    "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
    "react-native": {
      Alert: { alert: (...args) => dialogs.push(args) },
      Animated: { View: "AnimatedView" },
      ScrollView: "Scroll",
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      Switch: "Switch",
      StyleSheet: { create: (x) => x },
    },
    "src/components/AppIcons.tsx": { Feather: "Feather" },
    "src/components/NativeSelectionSheet.tsx": { NativeSelectionSheet: "Sheet" },
    "src/components/entryComposer/EntryComposerHeader.tsx": { EntryComposerHeader: "Header" },
    "src/components/appSettings/SettingsGroup.tsx": {
      SettingsGroup: "Group",
      SettingsHeading: "Heading",
    },
    "src/components/appSettings/SettingsRow.tsx": { SettingsRow: "Row" },
    "src/components/entryComposer/RecentFrequentEntryPicker.tsx": {
      RecentFrequentEntryPicker: "Recent",
    },
    "src/lib/appStorage.ts": { appStorage: api.storage },
    "src/lib/nativeToast.ts": { showNativeToast: (message) => messages.push(message) },
    "src/lib/currencyPreference.ts": currencyMock,
  });
  const { FrequentEntryPicker } = load("src/components/entryComposer/FrequentEntryPicker.tsx");
  const props = {
    userId: "user",
    bookId: "book",
    visible: true,
    disabled: false,
    hasDraftAmount: false,
    onSelect: (item, keepDraftAmount) => selected.push([item.id, keepDraftAmount]),
  };
  function render() {
    const [button, picker] = state.render(() => FrequentEntryPicker(props)).props.children;
    if (!picker) return { button: button.props };
    const sheet = picker;
    assert.equal(sheet.type, "Sheet");
    assert.equal(sheet.props.header.type, "Header");
    assert.equal(sheet.props.children.type, "Scroll");
    const [selection, recent] = sheet.props.children.props.children;
    assert.equal(selection.type.name, "FrequentEntrySelection");
    assert.equal(recent.type, "Recent");
    assert.equal(selection.props.saved, recent.props.saved);
    return {
      button: button.props,
      sheet: sheet.props,
      selection: selection.props,
      recent: recent.props,
    };
  }
  const savedIds = () =>
    Array.from(api.readFrequentEntries(api.storage, "user", "book"), (x) => x.id);
  return { render, props, selected, api, messages, dialogs, savedIds, load, state };
}

test("one sheet lets the user add and remove favorites without selecting or changing the draft", () => {
  const { render, selected, savedIds } = mountPicker();
  assert.equal(render().sheet, undefined);
  render().button.onPress();
  const opened = render();
  assert.equal(opened.sheet.title, "자주 쓰는 내역");
  assert.ok(opened.sheet.isOpen && opened.button.accessibilityState.expanded);
  assert.equal(opened.selection.saved.length, 0);
  assert.equal(opened.recent.bookId, "book");
  opened.recent.onAdd(entry("meal"));
  render().recent.onAdd(entry("meal"));
  render().recent.onAdd(entry("second"));
  assert.deepEqual(savedIds(), ["meal", "second"]);
  assert.equal(render().selection.saved.length, 2);
  render().selection.onRemove("meal");
  assert.deepEqual(savedIds(), ["second"]);
  assert.equal(render().recent.saved.length, 1);
  assert.ok(render().sheet.isOpen);
  render().sheet.onClose();
  render().sheet.onDismiss();
  assert.equal(render().sheet, undefined);
  assert.deepEqual(selected, []);
  render().button.onPress();
  assert.equal(render().selection.saved[0].id, "second");
});

test("one tap loads a favorite only after native dismissal, once, with the chosen amount mode", () => {
  const { render, api, selected, savedIds } = mountPicker();
  api.addFrequentEntry(api.storage, "user", "book", entry("meal"));
  for (const keepAmount of [false, true]) {
    render().button.onPress();
    const { selection } = render();
    const count = selected.length;
    selection.onSelect(selection.saved[0], keepAmount);
    const closing = render();
    assert.equal(closing.sheet.isOpen, false);
    assert.equal(selected.length, count);
    closing.sheet.onDismiss();
    closing.sheet.onDismiss();
    assert.equal(render().sheet, undefined);
    assert.equal(selected.length, count + 1);
    assert.deepEqual(selected.at(-1), ["meal", keepAmount]);
  }
  assert.deepEqual(savedIds(), ["meal"]);
});

test("closing the composer, locking it or switching the owner cancels a pending choice", () => {
  for (const change of [
    { disabled: true },
    { visible: false },
    { bookId: "second" },
    { userId: "new" },
  ]) {
    const { render, props, selected } = mountPicker();
    render().button.onPress();
    render().recent.onAdd(entry("meal"));
    const { selection, sheet } = render();
    selection.onSelect(selection.saved[0], true);
    Object.assign(props, change);
    assert.equal(render().sheet, undefined);
    sheet.onDismiss();
    assert.deepEqual(selected, []);
    render().button.onPress();
    if (props.disabled || !props.visible) assert.equal(render().sheet, undefined);
    else assert.equal(render().selection.saved.length, 0);
  }
});

test("a failed read does not reopen stale favorites or overwrite inaccessible data", () => {
  const { render, api, props, messages } = mountPicker();
  render().button.onPress();
  render().recent.onAdd(entry("meal"));
  props.bookId = "another";
  const getItem = api.storage.getItem;
  api.storage.getItem = () => {
    throw new Error("unavailable");
  };
  render().button.onPress();
  assert.equal(render().sheet, undefined);
  assert.match(messages.at(-1), /불러오지 못/);
  api.storage.getItem = getItem;
  render().button.onPress();
  assert.equal(render().selection.saved.length, 0);
});

test("a failed local write leaves both lists intact and the sheet usable", () => {
  const { render, api, selected, messages } = mountPicker();
  render().button.onPress();
  render().recent.onAdd(entry("meal"));
  api.storage.setItem = () => {
    throw new Error("full");
  };
  render().selection.onRemove("meal");
  render().recent.onAdd(entry("other"));
  assert.equal(render().selection.saved.length, 1);
  assert.equal(render().selection.saved[0].id, "meal");
  assert.match(messages.at(-1), /저장하지 못/);
  assert.ok(render().sheet.isOpen);
  assert.deepEqual(selected, []);
});

test("a move uses the latest saved entries, persists across opens and stays local to one ledger", () => {
  const { render, api, savedIds, selected, messages } = mountPicker();
  api.addFrequentEntry(api.storage, "user", "second", entry("one"));
  render().button.onPress();
  for (const id of ["one", "two", "three"]) render().recent.onAdd(entry(id));
  const before = render().selection;
  api.addFrequentEntry(api.storage, "user", "book", entry("four"));
  before.onMove(0, 2);
  assert.deepEqual(savedIds(), ["two", "three", "one", "four"]);
  assert.equal(api.readFrequentEntries(api.storage, "user", "second").length, 1);
  render().sheet.onClose();
  render().sheet.onDismiss();
  render().button.onPress();
  const ids = () => Array.from(render().selection.saved, ({ id }) => id);
  assert.deepEqual(ids(), savedIds());
  render().selection.onMove(3, 0);
  assert.deepEqual(savedIds(), ["four", "two", "three", "one"]);
  render().selection.onMove(0, -1);
  render().selection.onMove(3, 4);
  render().selection.onMove(1, 1);
  assert.deepEqual(ids(), ["four", "two", "three", "one"]);
  api.storage.setItem = () => {
    throw new Error("full");
  };
  render().selection.onMove(2, 1);
  assert.match(messages.at(-1), /저장하지 못/);
  assert.deepEqual(ids(), ["four", "two", "three", "one"]);
  assert.deepEqual(selected, []);
  assert.ok(render().sheet.isOpen);
});

function mountSelection() {
  const { load, state, selected, props, dialogs } = mountPicker();
  const { FrequentEntrySelection } = load(
    "src/components/entryComposer/FrequentEntrySelection.tsx",
  );
  const removed = [];
  const moves = [];
  const saved = [entry("meal"), entry("income", { amount: 25000, type: "income" })];
  const drag = { preview: null, handle: () => ({}) };
  const render = () => {
    const [header, group] = state.render(() =>
      FrequentEntrySelection({
        saved,
        drag,
        ...props,
        onRemove: (id) => removed.push(id),
        onMove: (from, to) => moves.push([from, to]),
      }),
    ).props.children;
    const toggle = header.props.children[1].props.children[1].props;
    const rows = group.props.children.map((item) => {
      const [body, handle] = item.type(item.props).props.children;
      const [amount, add] = body.props.trailing.props.children;
      assert.ok(!body.props.leading && !add);
      const button = handle.type(handle.props);
      return {
        body: body.props,
        handle: button.props,
        icon: button.props.children.props.name,
        amount: amount.props,
      };
    });
    return { toggle, rows };
  };
  return { render, props, selected, dialogs, removed, moves, unmount: state.unmount };
}

test("tapping the body loads once with the chosen amount and the right handle has separate actions", () => {
  const { render, selected, props, moves, dialogs } = mountSelection();
  const { toggle, rows } = render();
  assert.equal(toggle.accessibilityLabel, "금액 새로 입력");
  assert.equal(toggle.value, false);
  assert.match(rows[0].amount.children, /^-100/);
  assert.match(rows[1].amount.children, /^\+25,000/);
  assert.equal(rows[1].amount.numberOfLines, 1);
  assert.equal(rows[1].amount.adjustsFontSizeToFit, true);
  assert.equal(rows[0].icon, "menu");
  assert.equal(rows[0].handle.accessibilityRole, "adjustable");
  const adjust = (index, actionName) =>
    rows[index].handle.onAccessibilityAction({ nativeEvent: { actionName } });
  adjust(0, "decrement");
  adjust(0, "increment");
  adjust(1, "increment");
  adjust(1, "decrement");
  assert.deepEqual(moves, [
    [0, 1],
    [1, 0],
  ]);
  assert.deepEqual(selected, []);
  assert.deepEqual(dialogs, []);
  rows[1].body.onPress();
  props.hasDraftAmount = true;
  toggle.onValueChange(true);
  assert.equal(render().toggle.accessibilityLabel, "입력한 금액 유지");
  render().rows[1].body.onPress();
  assert.deepEqual(selected, [
    ["income", false],
    ["income", true],
  ]);
});

test("holding reveals only that row's trash, cancellation is harmless and a double tap asks once", () => {
  const { render, selected, dialogs, removed } = mountSelection();
  const row = (i) => render().rows[i];
  row(0).body.onLongPress();
  assert.equal(row(0).icon, "trash-2");
  assert.equal(row(1).icon, "menu");
  row(0).body.onPress();
  assert.equal(row(0).icon, "menu");
  assert.deepEqual(selected, []);
  row(0).body.onLongPress();
  row(1).body.onLongPress();
  assert.equal(row(0).icon, "menu");
  assert.equal(row(1).icon, "trash-2");
  assert.deepEqual(dialogs, []);
  const trash = row(1).handle;
  trash.onPress();
  trash.onPress();
  assert.equal(dialogs.length, 1);
  assert.deepEqual(removed, []);
  const [title, body, buttons] = dialogs[0];
  assert.match(title, /테스트/);
  assert.match(body, /원본/);
  assert.equal(buttons.length, 2);
  buttons.find((button) => button.style === "cancel").onPress();
  assert.equal(row(1).icon, "menu");
  assert.deepEqual(removed, []);
  row(0).body.onLongPress();
  row(0).handle.onPress();
  assert.equal(dialogs.length, 2);
  const confirm = dialogs[1][2].find((button) => button.style === "destructive");
  confirm.onPress();
  confirm.onPress();
  assert.deepEqual(removed, ["meal"]);
  assert.deepEqual(selected, []);
});

test("an accessibility removal still confirms and a stale dialog cannot remove another user's item", () => {
  const { render, dialogs, removed, unmount } = mountSelection();
  const remove = () =>
    render().rows[0].handle.onAccessibilityAction({ nativeEvent: { actionName: "remove" } });
  remove();
  assert.equal(dialogs.length, 1);
  dialogs[0][3].onDismiss();
  remove();
  assert.equal(dialogs.length, 2);
  unmount();
  dialogs[1][2].find((button) => button.style === "destructive").onPress();
  assert.deepEqual(removed, []);
});
