const { modules } = require("./annualReportHelpers.cjs");
const { getThemeTestMock } = require("./themeTestMocks.cjs");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const ts = require("typescript");
const { test } = require("node:test");
function load(file, dependencies, globals = {}) {
  const exports = {};
  vm.runInNewContext(
    ts.transpileModule(fs.readFileSync(file, "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
    }).outputText,
    {
      exports,
      ...globals,
      require(name) {
        const themeMock = getThemeTestMock(name);
        if (themeMock) return themeMock;
        if (name in dependencies) return dependencies[name];
        throw Error(name);
      },
    },
  );
  return exports;
}
function host() {
  const hooks = [];
  let cursor = 0,
    effects = [],
    dirty = false;
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const react = {
    useRef(value) {
      return (hooks[cursor++] ??= { current: value });
    },
    useState(initial) {
      const key = cursor++;
      if (!(key in hooks)) hooks[key] = typeof initial === "function" ? initial() : initial;
      return [
        hooks[key],
        (value) => {
          const next = typeof value === "function" ? value(hooks[key]) : value;
          if (!Object.is(next, hooks[key])) {
            hooks[key] = next;
            dirty = true;
          }
        },
      ];
    },
    useMemo(fn, deps) {
      const key = cursor++;
      if (!same(hooks[key]?.deps, deps)) hooks[key] = { deps, value: fn() };
      return hooks[key].value;
    },
    useCallback(fn, deps) {
      return react.useMemo(() => fn, deps);
    },
    useEffect(fn, deps) {
      const key = cursor++;
      if (!same(hooks[key]?.deps, deps)) {
        const old = hooks[key];
        hooks[key] = { deps };
        effects.push(() => {
          old?.cleanup?.();
          hooks[key].cleanup = fn();
        });
      }
    },
  };
  return {
    react,
    render(fn) {
      let result,
        count = 0;
      do {
        dirty = false;
        cursor = 0;
        effects = [];
        result = fn();
        effects.forEach((fn) => fn());
        assert.ok(++count < 20);
      } while (dirty);
      return result;
    },
    dispose() {
      hooks.forEach((h) => h?.cleanup?.());
    },
  };
}
const deferred = () => {
  let resolve, reject;
  const promise = new Promise((a, b) => {
    resolve = a;
    reject = b;
  });
  return { promise, resolve, reject };
};
const tick = async () => {
  for (let i = 0; i < 12; i++) await Promise.resolve();
};
const category = (id) => ({ id, label: id, iconName: "circle", source: "custom", type: "expense" });
const clone = (value) => JSON.parse(JSON.stringify(value));
function environment() {
  const disk = new Map(),
    server = new Map(),
    system = new Map(),
    systemWrites = [],
    cacheWrites = [],
    orders = new Map(),
    reads = [],
    writes = [],
    subscribers = new Set(),
    timers = new Map();
  let timerId = 0;
  let nextRead,
    nextWrite,
    nextSystemWrite,
    failCache = false,
    removed = 0;
  const copy = load("src/constants/categoryCustomizer.ts", {});
  const storage = load("src/lib/categoryCustomizationStorage.ts", {
    "../constants/categoryCustomizer": copy,
    "./appStorage": {
      appStorage: {
        getItem: (k) => disk.get(k) ?? null,
        setItem: (k, v) => {
          if (failCache) throw Error("disk full");
          cacheWrites.push(k);
          disk.set(k, v);
        },
      },
    },
  });
  const custom = load("src/lib/customCategories.ts", { "../constants/categoryCustomizer": copy });
  const sessions = load("src/lib/categorySaveSession.ts", {});
  const backend = {
    async fetchLedgerBookCategoryCustomization(book, type) {
      reads.push([book, type]);
      if (nextRead) {
        const read = nextRead;
        nextRead = null;
        return await read;
      }
      return snapshot(book, type);
    },
    async replaceLedgerBookCustomCategories(book, type, categories, order) {
      writes.push([book, type, clone(categories)]);
      if (nextWrite) {
        const write = nextWrite;
        nextWrite = null;
        await write;
      }
      server.set(book + type, clone(categories));
      orders.set(book + type, clone(order));
    },
    async replaceLedgerBookSystemCategoryCustomizations(book, type, params) {
      const {
        hiddenSystemCategoryIds,
        systemCategoryIconOverrides,
        systemCategoryLabelOverrides,
        categoryOrderIds,
      } = params;
      systemWrites.push([book, type, clone(params)]);
      if (nextSystemWrite) {
        const write = nextSystemWrite;
        nextSystemWrite = null;
        await write;
      }
      system.set(
        book + type,
        clone({
          hiddenSystemCategoryIds,
          systemCategoryIconOverrides,
          systemCategoryLabelOverrides,
        }),
      );
      orders.set(book + type, clone(categoryOrderIds));
    },
    logLedgerBookCategorySyncError: () => {},
    subscribeToLedgerBookCategoryChanges({ onChange }) {
      subscribers.add(onChange);
      return () => {
        subscribers.delete(onChange);
        removed++;
      };
    },
  };
  function snapshot(book = "book-a", type = "expense") {
    return {
      categoryOrderIds: orders.get(book + type) ?? [],
      customCategories: (server.get(book + type) ?? []).map((c) => ({
        ...c,
        source: "custom",
        type,
      })),
      hiddenSystemCategoryIds: [],
      systemCategoryIconOverrides: {},
      systemCategoryLabelOverrides: {},
      ...system.get(book + type),
    };
  }
  function mount(book = "book-a", type = "expense") {
    const h = host();
    let state;
    const props = { book, type };
    const { useCustomCategories } = load(
      "src/hooks/useCustomCategories.ts",
      {
        react: h.react,
        "../lib/categorySaveSession": sessions,
        "../lib/categoryCustomizationStorage": storage,
        "../lib/customCategories": custom,
        "../lib/ledgerBookCategories": backend,
        "../constants/categorySelector": {
          CATEGORY_ORDER_SAVE_DEBOUNCE_MS: 10,
          CATEGORY_SHARED_REFRESH_DEBOUNCE_MS: 10,
        },
      },
      {
        setTimeout: (fn) => {
          timers.set(++timerId, fn);
          return timerId;
        },
        clearTimeout: (id) => timers.delete(id),
      },
    );
    const render = () => (state = h.render(() => useCustomCategories(props.type, props.book)));
    render();
    return {
      props,
      render,
      get state() {
        return state;
      },
      async settle() {
        await tick();
        render();
      },
      dispose: h.dispose,
    };
  }
  return {
    mount,
    stored: (book = "book-a", type = "expense") =>
      storage.loadStoredCategoryCustomization(type, book ? `book.${book}` : null),
    server,
    systemWrites,
    cacheWrites,
    failCache() {
      failCache = true;
    },
    delaySystemWrite(p) {
      nextSystemWrite = p;
    },
    writes,
    reads,
    snapshot,
    delayRead(p) {
      nextRead = p;
    },
    delayWrite(p) {
      nextWrite = p;
    },
    notify() {
      subscribers.forEach((fn) => fn());
    },
    flushTimers() {
      const fns = [...timers.values()];
      timers.clear();
      fns.forEach((fn) => fn());
    },
    get removed() {
      return removed;
    },
  };
}
test("confirmed addition survives hook restart, server reload and offline cache reload", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  assert.equal(await ui.state.saveCustomCategories([category("교통비")]), true);
  ui.render();
  assert.equal(ui.state.customCategories[0].label, "교통비");
  ui.dispose();
  const restarted = e.mount();
  assert.equal(restarted.state.customCategories[0].label, "교통비");
  await restarted.settle();
  assert.equal(restarted.state.customCategories.length, 1);
  restarted.dispose();
  const read = deferred();
  e.delayRead(read.promise);
  const offline = e.mount();
  read.reject(Error("offline"));
  await offline.settle();
  assert.equal(offline.state.customCategories[0].label, "교통비");
  offline.dispose();
  assert.equal(e.removed, 3);
});
test("failed server save is not published or cached and can be retried", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  const write = deferred();
  e.delayWrite(write.promise);
  const result = ui.state.saveCustomCategories([category("new")]);
  ui.render();
  assert.equal(ui.state.isSavingCategories, true);
  assert.equal(ui.state.customCategories.length, 0);
  write.reject(Error("permission denied"));
  assert.equal(await result, false);
  ui.render();
  assert.equal(ui.state.isSavingCategories, false);
  assert.equal(e.stored().customCategories.length, 0);
  assert.equal(await ui.state.saveCustomCategories([category("new")]), true);
  ui.render();
  assert.equal(ui.state.customCategories.length, 1);
});
test("stale refresh finishing after addition cannot erase the confirmed category", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  const read = deferred();
  e.delayRead(read.promise);
  e.notify();
  e.flushTimers();
  assert.equal(await ui.state.saveCustomCategories([category("new")]), true);
  read.resolve(e.snapshot("missing"));
  await ui.settle();
  assert.equal(ui.state.customCategories.length, 1);
  assert.equal(e.stored().customCategories.length, 1);
});
test("initial load blocks replacing existing remote categories with an empty local snapshot", async () => {
  const e = environment();
  e.server.set("book-aexpense", [category("remote")]);
  const read = deferred();
  e.delayRead(read.promise);
  const ui = e.mount();
  assert.equal(ui.state.isLoadingCategories, true);
  assert.equal(await ui.state.saveCustomCategories([category("new")]), false);
  assert.equal(e.writes.length, 0);
  read.resolve(e.snapshot());
  await ui.settle();
  assert.equal(ui.state.customCategories[0].id, "remote");
});
test("failed initial fetch can be retried without restarting the app", async () => {
  const e = environment(),
    read = deferred();
  e.delayRead(read.promise);
  const ui = e.mount();
  read.reject(Error("offline"));
  await ui.settle();
  assert.equal(ui.state.isLoadingCategories, false);
  assert.equal(await ui.state.saveCustomCategories([category("new")]), false);
  ui.render();
  await ui.settle();
  assert.equal(await ui.state.saveCustomCategories([category("new")]), true);
});
test("duplicate submit is rejected while a save is pending", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  const write = deferred();
  e.delayWrite(write.promise);
  const first = ui.state.saveCustomCategories([category("new")]);
  assert.equal(await ui.state.saveCustomCategories([category("duplicate")]), false);
  write.resolve();
  assert.equal(await first, true);
  assert.equal(e.writes.length, 1);
});
test("queued order save uses the confirmed list instead of deleting the new category", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  const write = deferred();
  e.delayWrite(write.promise);
  const save = ui.state.saveCustomCategories([category("new")]);
  const order = ui.state.saveCategoryOrderIds(["new"]);
  await tick();
  assert.equal(e.writes.length, 1);
  write.resolve();
  await save;
  assert.equal(await order, true);
  await ui.settle();
  assert.equal(e.writes.length, 2);
  assert.equal(e.server.get("book-aexpense")[0].id, "new");
});
test("switching books during save cannot publish the previous book category in the next book", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  const write = deferred();
  e.delayWrite(write.promise);
  const save = ui.state.saveCustomCategories([category("old-book")]);
  await tick();
  ui.props.book = "book-b";
  ui.render();
  await ui.settle();
  write.resolve();
  assert.equal(await save, false);
  ui.render();
  assert.equal(ui.state.customCategories.length, 0);
  assert.equal(e.stored().customCategories.length, 1);
  assert.equal(e.stored("book-b").customCategories.length, 0);
});
test("local-only categories persist separately for income and expense", async () => {
  const e = environment(),
    expense = e.mount(null, "expense");
  await expense.settle();
  assert.equal(await expense.state.saveCustomCategories([category("local")]), true);
  expense.dispose();
  const restart = e.mount(null, "expense"),
    income = e.mount(null, "income");
  assert.equal(restart.state.customCategories[0].id, "local");
  assert.equal(income.state.customCategories.length, 0);
  assert.equal(e.writes.length, 0);
});

for (const entryType of ["expense", "income"])
  test(`settings ${entryType} form validates and preserves failed input until save succeeds`, async () => {
    const h = host(),
      copy = load("src/constants/categoryCustomizer.ts", {}),
      custom = load("src/lib/customCategories.ts", { "../constants/categoryCustomizer": copy });
    let saveResult = false,
      closed = false,
      saved,
      saveCount = 0,
      scope;
    const jsx = (type, props) => ({ type, props });
    const dependencies = {
      react: h.react,
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": { Text: "Text", View: "View", StyleSheet: { create: (s) => s } },
      "../../constants/categoryCustomizer": copy,
      "../../constants/appSettings": { AppSettingsCopy: {}, AppSettingsUi: {} },
      "../../constants/colors": { getAppColors: () => ({}) },
      "../AppIcons": { Feather: "Feather" },
      "../../constants/categories": {
        CATEGORY_OPTIONS: {
          expense: [{ id: "base", label: "기본" }],
          income: [{ id: "base", label: "기본" }],
        },
      },
      "../../constants/layout": { AppLayout: {} },
      "../../constants/uiStyles": { getSupportingTextStyle: () => ({}) },
      "../../lib/customCategories": custom,
      "../../hooks/useCustomCategories": {
        useCustomCategories: (type, book) => {
          scope = [type, book];
          return {
            customCategories: [category("기존")],
            systemCategoryLabelOverrides: { base: "수정한 기본" },
            saveCustomCategories: async (next) => {
              saved = next;
              saveCount++;
              return saveResult;
            },
          };
        },
      },
      "../ActionButton": { ActionButton: "ActionButton" },
      "./CategoryCreateModal": { CategoryCreateModal: "CategoryCreateModal" },
    };
    const exports = {};
    vm.runInNewContext(
      ts.transpileModule(
        fs.readFileSync("src/components/categorySelector/CategoryEditor.tsx", "utf8"),
        { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } },
      ).outputText,
      {
        exports,
        require: (name) => {
          const themeMock = getThemeTestMock(name);
          if (themeMock) return themeMock;
          if (name in dependencies) return dependencies[name];
          throw Error(name);
        },
      },
    );
    const render = () =>
      h.render(() =>
        exports.CategoryEditor({
          categories: dependencies["../../hooks/useCustomCategories"].useCustomCategories(
            entryType,
            "book-a",
          ),
          entryType,
          onClose: () => {
            closed = true;
          },
        }),
      );
    let form = render();
    await form.props.onSubmit();
    assert.equal(saveCount, 0);
    form.props.onChangeLabel("수정한 기본");
    form = render();
    await form.props.onSubmit();
    assert.equal(saveCount, 0);
    form.props.onChangeLabel("새 분류");
    form = render();
    await form.props.onSubmit();
    form = render();
    assert.equal(form.props.isOpen, true);
    assert.equal(form.props.label, "새 분류");
    assert.equal(form.props.errorMessage, copy.CategoryCustomizerCopy.saveError);
    assert.equal(closed, false);
    assert.deepEqual(scope, [entryType, "book-a"]);
    saveResult = true;
    await form.props.onSubmit();
    assert.equal(closed, true);
    assert.equal(saved.length, 2);
    assert.equal(saved[0].id, "기존");
    assert.equal(saved[1].type, entryType);
  });

test("order saves immediately, survives closing the screen and reloads after restart", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  await ui.state.saveCustomCategories([category("first"), category("second")]);
  ui.render();
  const write = deferred();
  e.delayWrite(write.promise);
  let finished = false;
  const save = ui.state.saveCategoryOrderIds(["second", "first"]).then((result) => {
    finished = true;
    return result;
  });
  await tick();
  assert.equal(finished, false);
  assert.equal(e.stored().categoryOrderIds.length, 0);
  write.resolve();
  assert.equal(await save, true);
  ui.dispose();
  const restarted = e.mount();
  await restarted.settle();
  assert.deepEqual(Array.from(restarted.state.categoryOrderIds), ["second", "first"]);
});
test("failed order save reports failure, retains the confirmed order and permits retry", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  await ui.state.saveCustomCategories([category("first"), category("second")]);
  ui.render();
  await ui.state.saveCategoryOrderIds(["first", "second"]);
  ui.render();
  const write = deferred();
  e.delayWrite(write.promise);
  const save = ui.state.saveCategoryOrderIds(["second", "first"]);
  write.reject(Error("offline"));
  assert.equal(await save, false);
  ui.render();
  assert.deepEqual(Array.from(ui.state.categoryOrderIds), ["first", "second"]);
  assert.deepEqual(Array.from(e.stored().categoryOrderIds), ["first", "second"]);
  assert.equal(await ui.state.saveCategoryOrderIds(["second", "first"]), true);
});

test("category manager tabs protect unsaved order and disable changes during saving", async () => {
  const h = host(),
    changes = [],
    alerts = [],
    save = deferred();
  let added = 0;
  const jsx = (type, props) => ({ type, props });
  const props = {
    entryType: "expense",
    onChangeEntryType: (value) => changes.push(value),
    onAdd: () => added++,
    creationModal: { type: "CreateModal", props: {} },
    categories: [category("first"), category("second")],
    isOpen: true,
    onClose: () => {},
    onChangeOrder: () => save.promise,
  };
  const categoryGridConstants = load("src/constants/categorySelector.ts", {});
  const categoryGrid = load("src/lib/categoryGrid.ts", {
    "../constants/categorySelector": categoryGridConstants,
  });
  const managementTile = modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Pressable: "Pressable",
      View: "View",
      StyleSheet: { create: (styles) => styles },
    },
    "@react-native-menu/menu": { MenuView: "MenuView" },
    "src/components/categorySelector/CategoryGridItem.tsx": { CategoryGridItem: "GridItem" },
  })("src/components/categorySelector/CategoryManageTile.tsx");
  const { CategoryManageModal } = load(
    "src/components/categorySelector/CategoryManageModal.tsx",
    {
      "@react-native-menu/menu": { MenuView: "MenuView" },
      "../NativeSelectionSheet": { NativeSelectionSheet: "Sheet" },
      react: h.react,
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": {
        Modal: "Modal",
        Pressable: "Pressable",
        ScrollView: "ScrollView",
        Text: "Text",
        View: "View",
        StyleSheet: { create: (s) => s },
        Alert: { alert: (...args) => alerts.push(args) },
      },
      "../AppIcons": { Feather: "Feather" },
      "../entryComposer/EntryComposerHeader": { EntryComposerHeader: "Header" },
      "../ActionButton": { ActionButton: "ActionButton" },
      "../ModalCloseButton": { ModalCloseButton: "ModalCloseButton" },
      "../../constants/scroll": {},
      "../../constants/settingsGroupStyles": {
        SettingsGroupDesign: {},
        getSettingsGroupStyles: () => ({ card: {} }),
      },
      "../../constants/categoryCustomizer": load("src/constants/categoryCustomizer.ts", {}),
      "../../constants/categorySelector": categoryGridConstants,
      "../../lib/categoryGrid": categoryGrid,
      "./CategoryManageTile": managementTile,
      "../../constants/colors": { getAppColors: () => ({}) },
      "../../constants/layout": { AppLayout: {} },
      "../../constants/uiStyles": { getSupportingTextStyle: () => ({}) },
    },
    { setTimeout: () => 1, clearTimeout: () => {} },
  );
  function nodes(root) {
    return !root || typeof root !== "object"
      ? []
      : [root, ...[root.props?.children].flat(Infinity).flatMap(nodes)];
  }
  let tree;
  const render = () => {
    tree = h.render(() => CategoryManageModal(props));
    return nodes(tree);
  };
  const header = () => tree.props.header.props;
  let all = render();
  assert.equal(header().actionDisabled, true);
  header().onSelectType("income");
  assert.deepEqual(changes, ["income"]);
  changes.length = 0;
  all
    .find(
      (n) =>
        n.props?.label ===
        load("src/constants/categoryCustomizer.ts", {}).CategoryCustomizerCopy.moveNextAction,
    )
    .props.onPress();
  all = render();
  header().onSelectType("income");
  assert.equal(alerts.length, 1);
  assert.equal(changes.length, 0);
  alerts[0][2][1].onPress();
  assert.deepEqual(changes, ["income"]);
  assert.equal(header().actionDisabled, false);
  header().onAction();
  all = render();
  assert.equal(header().saving, true);
  assert.equal(header().typeDisabled, true);
  assert.equal(all.find((n) => n.type === "ActionButton").props.disabled, true);
  assert.ok(all.filter((n) => n.props?.category).every((n) => n.props.disabled));
  save.resolve(false);
  await tick();
  all = render();
  assert.equal(header().typeDisabled, false);
  props.entryType = "income";
  props.categories = [{ ...category("salary"), type: "income" }];
  all = render();
  assert.equal(header().type, "income");
  assert.equal(all.filter((n) => n.props?.category).length, 1);
  const edited = [],
    deleted = [];
  props.onEdit = (value) => edited.push(value.id);
  props.onDelete = (value) => deleted.push(value.id);
  props.categories = [category("first"), category("second")];
  all = render();
  const rowNode = all.find((n) => n.props?.category?.id === "second");
  const row = rowNode.type(rowNode.props);
  assert.equal(row.type, "Pressable");
  row.props.onPress();
  all = render();
  assert.equal(
    all.find(
      (n) =>
        n.props?.label ===
        load("src/constants/categoryCustomizer.ts", {}).CategoryCustomizerCopy.moveNextAction,
    ).props.disabled,
    true,
  );
  const menu = row.props.children;
  assert.equal(menu.type, "MenuView");
  assert.equal(menu.props.shouldOpenOnLongPress, true);
  assert.equal(menu.props.children.props.pointerEvents, "none");
  menu.props.onPressAction({ nativeEvent: { event: "edit" } });
  menu.props.onPressAction({ nativeEvent: { event: "delete" } });
  assert.deepEqual(edited, ["second"]);
  assert.deepEqual(deleted, ["second"]);
});

const systemEdit = {
  systemCategoryIconOverrides: { food: "coffee" },
  systemCategoryLabelOverrides: { food: "외식" },
};

test("system edits and hides publish once only after confirmation and survive failed retries", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  assert.equal(e.cacheWrites.length, 1);
  const first = deferred();
  e.delaySystemWrite(first.promise);
  const save = ui.state.saveSystemCategoryCustomizations(systemEdit);
  ui.render();
  assert.equal(ui.state.isSavingCategories, true);
  assert.equal(await ui.state.saveHiddenSystemCategoryIds(["book"]), false);
  assert.equal(await ui.state.saveCustomCategories([category("new")]), false);
  assert.equal(ui.state.systemCategoryLabelOverrides.food, undefined);
  assert.equal(e.stored().systemCategoryIconOverrides.food, undefined);
  first.reject(Error("offline"));
  assert.equal(await save, false);
  ui.render();
  assert.equal(ui.state.isSavingCategories, false);
  assert.equal(e.cacheWrites.length, 1);
  assert.equal(e.systemWrites.length, 1);
  assert.equal(await ui.state.saveSystemCategoryCustomizations(systemEdit), true);
  ui.render();
  assert.equal(e.cacheWrites.length, 2);
  assert.equal(ui.state.systemCategoryLabelOverrides.food, "외식");
  assert.equal(e.stored().systemCategoryIconOverrides.food, "coffee");
  const hide = deferred();
  e.delaySystemWrite(hide.promise);
  const pending = ui.state.saveHiddenSystemCategoryIds(["book"]);
  ui.render();
  assert.equal(ui.state.hiddenSystemCategoryIds.length, 0);
  hide.reject(Error("permission denied"));
  assert.equal(await pending, false);
  ui.render();
  assert.equal(ui.state.hiddenSystemCategoryIds.length, 0);
  assert.equal(e.stored().hiddenSystemCategoryIds.length, 0);
  assert.equal(await ui.state.saveHiddenSystemCategoryIds(["book"]), true);
  assert.equal(e.cacheWrites.length, 3);
  ui.dispose();
  const restarted = e.mount();
  await restarted.settle();
  assert.deepEqual(clone(restarted.state.hiddenSystemCategoryIds), ["book"]);
  assert.equal(restarted.state.systemCategoryLabelOverrides.food, "외식");
  assert.equal(restarted.state.systemCategoryIconOverrides.food, "coffee");
  restarted.dispose();
});

test("a delayed refresh and queued reorder cannot revert a confirmed system edit", async () => {
  const e = environment(),
    ui = e.mount();
  await ui.settle();
  const read = deferred(),
    write = deferred();
  e.delayRead(read.promise);
  e.notify();
  e.flushTimers();
  e.delaySystemWrite(write.promise);
  const save = ui.state.saveSystemCategoryCustomizations(systemEdit);
  const order = ui.state.saveCategoryOrderIds(["food", "book"]);
  await tick();
  assert.equal(e.systemWrites.length, 1);
  write.resolve();
  assert.equal(await save, true);
  assert.equal(await order, true);
  read.resolve(e.snapshot("missing"));
  await ui.settle();
  assert.equal(ui.state.isSavingCategories, false);
  assert.equal(e.systemWrites[1][2].systemCategoryLabelOverrides.food, "외식");
  assert.equal(ui.state.systemCategoryIconOverrides.food, "coffee");
  assert.deepEqual(clone(e.stored().categoryOrderIds), ["food", "book"]);
  ui.dispose();
});

test("initial reads, book changes and type switches isolate system category saves", async () => {
  for (const key of ["book", "type"]) {
    const e = environment(),
      ui = e.mount();
    assert.equal(await ui.state.saveSystemCategoryCustomizations(systemEdit), false);
    ui.render();
    await ui.settle();
    assert.equal(e.systemWrites.length, 0);
    const write = deferred();
    e.delaySystemWrite(write.promise);
    const save = ui.state.saveSystemCategoryCustomizations(systemEdit);
    await tick();
    ui.props[key] = key === "book" ? "book-b" : "income";
    ui.render();
    await ui.settle();
    write.resolve();
    assert.equal(await save, false);
    ui.render();
    assert.equal(ui.state.systemCategoryLabelOverrides.food, undefined);
    assert.equal(
      e.stored(ui.props.book, ui.props.type).systemCategoryIconOverrides.food,
      undefined,
    );
    assert.equal(e.stored().systemCategoryIconOverrides.food, "coffee");
    ui.dispose();
  }
});

test("local cache errors block local-only edits but do not undo a confirmed server result", async () => {
  for (const book of ["book-a", null]) {
    const e = environment(),
      ui = e.mount(book);
    await ui.settle();
    e.failCache();
    assert.equal(await ui.state.saveSystemCategoryCustomizations(systemEdit), Boolean(book));
    ui.render();
    assert.equal(ui.state.systemCategoryLabelOverrides.food, book ? "외식" : undefined);
    assert.equal(ui.state.isSavingCategories, false);
    ui.dispose();
  }
});
