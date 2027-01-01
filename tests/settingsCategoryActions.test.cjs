const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, nodes, native } = require("./settingsViews.cjs");

function setup() {
  const host = hooks();
  const alerts = [];
  const writes = [];
  let hasLoans = false;
  const category = {
    id: "custom-category-loan-repayment",
    label: "상환",
    iconName: "circle",
    source: "custom",
    type: "expense",
  };
  const customization = {
    customCategories: [category],
    categoryOrderIds: [],
    hiddenSystemCategoryIds: [],
    systemCategoryIconOverrides: {},
    systemCategoryLabelOverrides: {},
    saveCustomCategories: async (next) => {
      writes.push(next);
      return true;
    },
    saveHiddenSystemCategoryIds: async (next) => {
      writes.push(next);
      return true;
    },
  };
  const load = loadSettings({
    react: host.react,
    "react-native": { ...native, Alert: { alert: (...args) => alerts.push(args) } },
    "src/hooks/useCustomCategories.ts": { useCustomCategories: () => customization },
    "src/lib/ledgerBookCategories.ts": { hasLedgerBookLoans: async () => hasLoans },
    "src/components/categorySelector/CategoryGrid.tsx": { CategoryGrid: "Grid" },
    "src/components/categorySelector/CategoryEditor.tsx": { CategoryEditor: "Editor" },
  });
  const { CategorySelector } = load("src/components/CategorySelector.tsx");
  const changes = [];
  return {
    changes,
    category,
    alerts,
    writes,
    customization,
    loans: (value) => {
      hasLoans = value;
    },
    render: () =>
      host.render(() => {
        const tree = nodes(
          CategorySelector({
            userId: "me",
            bookId: "book",
            entryType: "expense",
            selectedCategoryId: category.id,
            onSelectCategory: (next) => changes.push(next),
            categories: [],
          }),
        );
        const grid = tree.find((node) => node.type === "Grid");
        return {
          ...grid.props,
          creationModal: tree.find((node) => node.type === "Editor") ?? null,
        };
      }),
  };
}

test("entry category grid opens editing with the selected category", () => {
  const ui = setup();
  ui.render().onEdit(ui.category);
  const modal = ui.render().creationModal;
  assert.equal(modal.props.category.id, ui.category.id);
  modal.props.onClose();
  assert.equal(ui.render().creationModal, null);
});

test("entry category deletion requires confirmation and rechecks registered loans", async () => {
  const ui = setup();
  ui.loans(true);
  await ui.render().onDelete(ui.category);
  assert.equal(ui.alerts[0][1], "대출이 등록되어 있어 삭제할 수 없어요.");
  assert.equal(ui.writes.length, 0);
  ui.loans(false);
  await ui.render().onDelete(ui.category);
  assert.equal(ui.writes.length, 0);
  ui.loans(true);
  await ui.alerts.at(-1)[2][1].onPress();
  assert.equal(ui.writes.length, 0);
  ui.loans(false);
  await ui.render().onDelete(ui.category);
  await ui.alerts.at(-1)[2][1].onPress();
  assert.equal(ui.writes[0].length, 0);
  assert.deepEqual(ui.changes, [null]);
});

test("entry deleting a system category hides it after confirmation", async () => {
  const ui = setup();
  await ui.render().onDelete({ id: "food", label: "식비", source: "system" });
  await ui.alerts.at(-1)[2][1].onPress();
  assert.deepEqual(Array.from(ui.writes[0]), ["food"]);
  assert.deepEqual(ui.changes, []);
});

test("editing a custom category preserves its id and retains input on save failure", async () => {
  const host = hooks();
  let closed = false;
  let saved;
  let succeeds = false;
  const category = {
    id: "custom-category-loan-repayment",
    label: "상환",
    iconName: "circle",
    source: "custom",
    type: "expense",
  };
  const categories = {
    customCategories: [category],
    systemCategoryLabelOverrides: {},
    saveCustomCategories: async (next) => {
      saved = next;
      return succeeds;
    },
  };
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: host.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "src/components/categorySelector/CategoryCreateModal.tsx": { CategoryCreateModal: "Form" },
  });
  const { CategoryEditor } = load("src/components/categorySelector/CategoryEditor.tsx");
  const render = () =>
    host.render(() =>
      CategoryEditor({
        category,
        categories,
        entryType: "expense",
        onClose: () => {
          closed = true;
        },
      }),
    ).props;
  assert.equal(render().label, "상환");
  render().onChangeLabel("대출 원금");
  render().onChangeIcon("credit-card");
  await render().onSubmit();
  assert.equal(closed, false);
  assert.ok(render().errorMessage);
  assert.equal(render().label, "대출 원금");
  assert.equal(saved[0].id, category.id);
  assert.equal(saved[0].iconName, "credit-card");
  succeeds = true;
  await render().onSubmit();
  assert.equal(closed, true);
});

test("entry and lookup lists agree on hidden, renamed and ordered categories", () => {
  const h = hooks();
  const state = {
    categoryOrderIds: ["added", "a", "hidden"],
    customCategories: [
      { id: "added", source: "custom", label: "교통", iconName: "truck", type: "expense" },
    ],
    hiddenSystemCategoryIds: ["hidden"],
    systemCategoryIconOverrides: { a: "coffee" },
    systemCategoryLabelOverrides: { a: "음료" },
  };
  const base = ["a", "hidden", "b"].map((id) => ({
    id,
    source: "system",
    label: id,
    iconName: "circle",
    type: "expense",
  }));
  const empty = { ...state, categoryOrderIds: [], customCategories: [] };
  const load = loadSettings({
    react: { ...require("react"), ...h.react },
    "src/hooks/useCustomCategories.ts": {
      useCustomCategories: (type) => (type === "income" ? empty : state),
    },
    "src/constants/categories.ts": { CATEGORY_OPTIONS: { expense: base, income: [] } },
    "react-native": { ...native, Animated: { View: "AnimatedView" } },
    "src/lib/ledgerBookCategories.ts": {},
    "src/components/categorySelector/CategoryEditor.tsx": { CategoryEditor: "Editor" },
    "src/components/categorySelector/CategoryCreateModal.tsx": { CategoryCreateModal: "Form" },
  });
  const { CategorySelector } = load("src/components/CategorySelector.tsx");
  const { useLedgerCategories } = load("src/hooks/useLedgerCategories.ts");
  const changes = [];
  const render = () =>
    h.render(() => ({
      entry: nodes(
        CategorySelector({
          userId: "me",
          bookId: "book",
          categories: base,
          entryType: "expense",
          selectedCategoryId: "a",
          onSelectCategory: (c) => changes.push(c),
        }),
      ).flatMap((node) => (node.props.items ? nodes(node.type(node.props)) : [node])),
      lookup: useLedgerCategories("book"),
    }));
  const { entry, lookup } = render();
  const tiles = entry.filter((n) => n.props.position);
  const describe = (categories) => Array.from(categories, (c) => [c.id, c.label, c.iconName]);
  for (const categories of [tiles.map((n) => n.props.category), lookup]) {
    assert.deepEqual(describe(categories), [
      ["added", "교통", "truck"],
      ["a", "음료", "coffee"],
      ["b", "b", "circle"],
    ]);
  }
  assert.equal(render().lookup, lookup);
  const tileButton = (tile, extra = {}) => tile.type({ ...tile.props, ...extra }).props.children;
  const button = tileButton(tiles[1]);
  assert.equal(button.props.accessibilityState.selected, true);
  for (const [tile, extra, expected] of [
    [tiles[0], {}, ["edit", "delete", "next"]],
    [tiles[1], {}, ["edit", "delete", "previous", "next"]],
    [tiles[2], {}, ["edit", "delete", "previous"]],
    [tiles[1], { editable: false }, []],
  ]) {
    assert.deepEqual(
      Array.from(tileButton(tile, extra).props.accessibilityActions ?? [], (item) => item.name),
      expected,
    );
  }
  button.props.onPress();
  assert.equal(changes[0].id, "a");
  button.props.onAccessibilityAction({ nativeEvent: { actionName: "edit" } });
  const editor = render().entry.find((n) => n.props.onSaved);
  assert.equal(editor.props.category.id, "a");
  editor.props.onSaved({ ...editor.props.category, label: "과일" });
  assert.equal(changes.at(-1).label, "과일");
  editor.props.onClose();
  assert.equal(
    render().entry.some((n) => n.props.onSaved),
    false,
  );
  h.unmount();
});

test("system category edits reject blank and duplicate labels before saving and update selection once", async () => {
  const h = hooks(),
    saved = [],
    selected = [];
  let closed = 0;
  let confirmSave;
  const load = modules({
    react: h.react,
    "react/jsx-runtime": { jsx: (type, props) => ({ type, props }) },
    "src/components/categorySelector/CategoryCreateModal.tsx": { CategoryCreateModal: "Form" },
  });
  const { CategoryEditor } = load("src/components/categorySelector/CategoryEditor.tsx");
  const { CategoryCustomizerCopy } = load("src/constants/categoryCustomizer.ts");
  const category = {
    source: "system",
    type: "expense",
    id: "food",
    label: "식비",
    iconName: "coffee",
  };
  const baseCategories = [category, { ...category, id: "book", label: "도서" }];
  const categories = {
    customCategories: [{ id: "c", label: "간식", source: "custom" }],
    hiddenSystemCategoryIds: [],
    systemCategoryIconOverrides: {},
    systemCategoryLabelOverrides: { book: "책" },
    saveSystemCategoryCustomizations: (value) => {
      saved.push(value);
      return new Promise((resolve) => {
        confirmSave = resolve;
      });
    },
  };
  const read = () =>
    h.render(() =>
      CategoryEditor({
        category,
        entryType: "expense",
        baseCategories,
        categories,
        onSaved: (c) => selected.push(c),
        onClose: () => closed++,
      }),
    ).props;
  for (const label of ["  ", " 책 ", "간식"]) {
    read().onChangeLabel(label);
    await read().onSubmit();
    assert.equal(
      read().errorMessage,
      label.trim() ? CategoryCustomizerCopy.duplicateError : CategoryCustomizerCopy.emptyError,
    );
    assert.equal(closed, 0);
    assert.equal(saved.length, 0);
  }
  read().onChangeLabel(" 외식 ");
  read().onChangeIcon("shopping-bag");
  const pending = read().onSubmit();
  assert.equal(saved.length, 1);
  assert.equal(closed, 0);
  assert.equal(selected.length, 0);
  confirmSave(false);
  await pending;
  assert.equal(read().errorMessage, CategoryCustomizerCopy.saveError);
  assert.equal(read().label, " 외식 ");
  assert.equal(read().iconName, "shopping-bag");
  assert.equal(closed, 0);
  assert.equal(selected.length, 0);
  const retry = read().onSubmit();
  confirmSave(true);
  await retry;
  assert.equal(saved.length, 2);
  assert.equal(saved[0].systemCategoryLabelOverrides.food, "외식");
  assert.equal(saved[0].systemCategoryLabelOverrides.book, "책");
  assert.equal(saved[0].systemCategoryIconOverrides.food, "shopping-bag");
  assert.equal(selected.length, 1);
  assert.equal(selected[0].id, category.id);
  assert.equal(closed, 1);
  h.unmount();
});

test("a failed system category hide keeps the selected entry category and allows retry", async () => {
  const alerts = [];
  const load = modules({
    "react-native": { Alert: { alert: (...args) => alerts.push(args) } },
    "src/lib/ledgerBookCategories.ts": {},
  });
  const { confirmCategoryDeletion } = load(
    "src/components/categorySelector/confirmCategoryDeletion.ts",
  );
  const { CategoryCustomizerCopy } = load("src/constants/categoryCustomizer.ts");
  let deleted = 0,
    succeeds = false;
  const remove = async () => {
    await confirmCategoryDeletion({
      category: { source: "system", id: "food" },
      bookId: "book",
      customization: {
        hiddenSystemCategoryIds: [],
        saveHiddenSystemCategoryIds: async () => succeeds,
      },
      onDeleted: () => deleted++,
    });
    await alerts.at(-1)[2][1].onPress();
  };
  await remove();
  assert.equal(deleted, 0);
  assert.equal(alerts.at(-1)[0], CategoryCustomizerCopy.saveError);
  succeeds = true;
  await remove();
  assert.equal(deleted, 1);
});
