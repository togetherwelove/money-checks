const assert = require("node:assert/strict");
const test = require("node:test");
const { setImmediate: tick } = require("node:timers/promises");
const { hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, native, nodes, renderTree } = require("./settingsViews.cjs");

class Offset {
  setValue(value) {
    this.value = value;
  }
  getTranslateTransform() {
    return [{ translateX: this.value?.x ?? 0 }, { translateY: this.value?.y ?? 0 }];
  }
}

const touch = (pageX = 0, pageY = 0, count = 1) => ({
  nativeEvent: { pageX, pageY, touches: Array(count).fill({ pageX, pageY }) },
});
const style = (node) => Object.assign({}, ...[node.props.style].flat());
const buttons = (node) => nodes(node).filter(({ type }) => type === "Pressable");
const action = (grid, name) =>
  grid.alerts
    .at(-1)[2]
    .find((item) => item.text === name)
    .onPress?.();

function setup({ automatic = false, ready = true, type = "expense" } = {}) {
  const host = hooks();
  const alerts = [];
  const locks = [];
  const changes = [];
  const writes = [];
  const categories = ["식비", "교통", "선물"].map((label, index) => ({
    id: String(index),
    label,
    type,
    source: "system",
    iconName: "coffee",
  }));
  const customization = {
    categoryOrderIds: [],
    customCategories: [],
    hiddenSystemCategoryIds: [],
    systemCategoryLabelOverrides: {},
    systemCategoryIconOverrides: {},
    async saveCategoryOrderIds(ids) {
      writes.push([...ids]);
      customization.categoryOrderIds = ids;
      return true;
    },
    async saveHiddenSystemCategoryIds(ids) {
      customization.hiddenSystemCategoryIds = ids;
      return true;
    },
    async saveCustomCategories(next) {
      customization.customCategories = next;
      return true;
    },
  };
  const load = loadSettings({
    react: { ...require("react"), ...host.react },
    "react-native": {
      ...native,
      Animated: { View: "AnimatedView", ValueXY: Offset },
      Alert: { alert: (...args) => alerts.push(args) },
    },
    "src/hooks/useCustomCategories.ts": { useCustomCategories: () => customization },
    "src/components/categorySelector/CategoryCreateModal.tsx": { CategoryCreateModal: "Form" },
    "src/lib/ledgerBookCategories.ts": {},
  });
  const { CategorySelector } = load("src/components/CategorySelector.tsx");
  const { appStorage } = load("src/lib/appStorage.ts");
  const frequency = load("src/lib/categoryFrequency.ts");
  frequency.setFrequentCategories(appStorage, "me", automatic);
  const props = {
    categories,
    userId: "me",
    bookId: "shared",
    entryType: type,
    title: "분류",
    selectedCategoryId: "0",
    onSelectCategory: (item) => changes.push(item),
    onDragChange: (locked) => locks.push(locked),
    history: {
      isCategoryHistoryReady: ready,
      visibleMonth: new Date(2026, 11, 13),
      entries: [{ id: "e", type, authorId: "me", categoryId: "2", date: "2026-12-12" }],
    },
  };
  const render = () => host.render(() => nodes(renderTree(CategorySelector(props))));
  const view = () => render().find((node) => node.props.onTouchMove);
  const button = (label) => buttons(view()).find((node) => node.props.accessibilityLabel === label);
  const labels = () => Array.from(buttons(view()), (node) => node.props.accessibilityLabel);
  const hold = (label) => {
    view().props.onTouchStart(touch());
    button(label).props.onLongPress(touch());
  };
  const release = (x = 0, y = 0) => view().props.onTouchEnd(touch(x, y, 0));
  const form = () => render().find((node) => node.type === "Form")?.props;
  return {
    alerts,
    locks,
    changes,
    writes,
    props,
    customization,
    view,
    button,
    labels,
    hold,
    release,
    render,
    form,
    unmount: host.unmount,
    appStorage,
    sortSwitch: () => render().find((node) => node.type === "Switch")?.props,
    automatic: (userId = "me") => frequency.prefersFrequentCategories(appStorage, userId),
  };
}

test("a drag makes room, commits once on release, preserves selection and leaves add at the end", async () => {
  const ui = setup();
  const positions = () =>
    nodes(ui.view())
      .filter((node) => node.type === "AnimatedView")
      .map(style);
  const before = positions();
  const add = style(ui.button("분류 추가"));
  const delta = before[2].left - before[0].left;
  ui.hold("식비");
  ui.view().props.onTouchMove(touch(delta));
  assert.equal(positions()[1].left, before[0].left);
  assert.equal(positions()[2].left, before[1].left);
  assert.equal(style(ui.button("분류 추가")).left, add.left);
  assert.deepEqual(ui.writes, []);
  ui.release(delta);
  ui.release(delta);
  await tick();
  assert.deepEqual(ui.writes, [["1", "2", "0"]]);
  assert.deepEqual(ui.locks, [true, false]);
  assert.deepEqual(ui.labels(), ["교통", "선물", "식비", "분류 추가"]);
  assert.equal(ui.button("식비").props.accessibilityState.selected, true);
  assert.deepEqual(ui.changes, []);
  assert.deepEqual(ui.alerts, []);
  ui.unmount();
});

test("a hold offers edit and delete, with a separate confirmation before clearing selection", async () => {
  const ui = setup();
  ui.hold("식비");
  ui.release(1, 1);
  assert.equal(ui.alerts[0][0], "식비");
  assert.equal(
    ui.alerts[0][2].some((item) => item.text === "수정"),
    true,
  );
  await action(ui, "삭제");
  assert.match(ui.alerts.at(-1)[1], /식비/);
  assert.deepEqual(ui.changes, []);
  assert.deepEqual(ui.customization.hiddenSystemCategoryIds, []);
  await action(ui, "삭제");
  assert.deepEqual(ui.changes, [null]);
  assert.deepEqual(ui.labels(), ["교통", "선물", "분류 추가"]);
  assert.deepEqual(ui.writes, []);
  ui.unmount();
});

for (const type of ["expense", "income"]) {
  test(
    type + " plus opens the correct editor and only a successful save selects the new item",
    async () => {
      const ui = setup({ type });
      const plus = ui.button("분류 추가");
      assert.equal(style(plus).borderStyle, "dashed");
      assert.equal(style(plus).alignItems, "center");
      assert.equal(style(plus).justifyContent, "center");
      assert.equal(plus.props.children.props.name, "plus");
      plus.props.onPress();
      assert.equal(ui.form().title, type === "expense" ? "지출 분류 추가" : "수입 분류 추가");
      ui.form().onChangeLabel("교통");
      await ui.form().onSubmit();
      assert.ok(ui.form().errorMessage);
      assert.deepEqual(ui.changes, []);
      ui.form().onChangeLabel("새 항목");
      await ui.form().onSubmit();
      assert.equal(ui.form(), undefined);
      assert.equal(ui.changes[0].label, "새 항목");
      assert.equal(ui.changes[0].type, type);
      assert.deepEqual(ui.labels().slice(-2), ["새 항목", "분류 추가"]);
      ui.unmount();
    },
  );
}

test("automatic sorting is visible and a drag never writes a personal ranking into the shared ledger", async () => {
  const ui = setup({ automatic: true });
  assert.equal(ui.sortSwitch().value, true);
  assert.deepEqual(ui.labels(), ["선물", "식비", "교통", "분류 추가"]);
  ui.hold("선물");
  ui.release(64);
  assert.equal(ui.alerts.at(-1)[0], "자동 정렬을 끌까요?");
  action(ui, "취소");
  assert.equal(ui.automatic(), true);
  assert.deepEqual(ui.writes, []);
  ui.hold("선물");
  ui.release(64);
  action(ui, "끄기");
  assert.equal(ui.automatic(), false);
  assert.equal(ui.sortSwitch().value, false);
  assert.deepEqual(ui.labels(), ["식비", "교통", "선물", "분류 추가"]);
  assert.deepEqual(ui.writes, []);
  ui.button("교통").props.onAccessibilityAction({ nativeEvent: { actionName: "previous" } });
  await tick();
  assert.deepEqual(ui.writes, [["1", "0", "2"]]);
  ui.unmount();
});

for (const type of ["expense", "income"]) {
  test(
    type + " switch immediately ranks and restores without editing the draft or shared order",
    () => {
      const ui = setup({ type });
      ui.customization.categoryOrderIds = ["1", "0", "2"];
      const manual = ["교통", "식비", "선물", "분류 추가"];
      assert.equal(ui.sortSwitch().accessibilityLabel, "자동 정렬");
      assert.equal(ui.sortSwitch().value, false);
      assert.deepEqual(ui.labels(), manual);
      ui.sortSwitch().onValueChange(true);
      assert.equal(ui.automatic(), true);
      assert.equal(ui.automatic("other"), false);
      assert.equal(ui.sortSwitch().value, true);
      assert.deepEqual(ui.labels(), ["선물", "교통", "식비", "분류 추가"]);
      assert.equal(ui.button("식비").props.accessibilityState.selected, true);
      ui.sortSwitch().onValueChange(false);
      assert.equal(ui.automatic(), false);
      assert.equal(ui.sortSwitch().value, false);
      assert.deepEqual(ui.labels(), manual);
      assert.deepEqual(ui.changes, []);
      assert.deepEqual(ui.writes, []);
      assert.deepEqual(ui.alerts, []);
      ui.unmount();
    },
  );
}

test("waiting for history keeps the switch operable and never reorders mid-entry", () => {
  const ui = setup({ ready: false });
  ui.sortSwitch().onValueChange(true);
  assert.equal(ui.sortSwitch().accessibilityLabel, "자동 정렬 대기");
  assert.equal(ui.sortSwitch().value, true);
  ui.props.history.isCategoryHistoryReady = true;
  assert.deepEqual(ui.labels(), ["식비", "교통", "선물", "분류 추가"]);
  ui.sortSwitch().onValueChange(false);
  ui.sortSwitch().onValueChange(true);
  assert.equal(ui.sortSwitch().accessibilityLabel, "자동 정렬");
  assert.equal(ui.labels()[0], "선물");
  ui.unmount();
});

test("a failed preference write leaves the switch and order unchanged", () => {
  for (const automatic of [true, false]) {
    const ui = setup({ automatic });
    const before = ui.labels();
    ui.appStorage[automatic ? "removeItem" : "setItem"] = () => {
      throw new Error("Storage unavailable");
    };
    ui.sortSwitch().onValueChange(!automatic);
    assert.equal(ui.sortSwitch().value, automatic);
    assert.equal(ui.automatic(), automatic);
    assert.deepEqual(ui.labels(), before);
    assert.match(ui.alerts.at(-1)[0], /설정을 저장하지 못했어요/);
    assert.deepEqual(ui.writes, []);
    ui.unmount();
  }
});

test("disabled forms and missing accounts cannot change category sorting", () => {
  const ui = setup();
  ui.props.disabled = true;
  assert.equal(ui.sortSwitch().disabled, true);
  ui.sortSwitch().onValueChange(true);
  assert.equal(ui.automatic(), false);
  ui.props.disabled = false;
  ui.props.bookId = null;
  assert.equal(ui.sortSwitch(), undefined);
  ui.props.bookId = "shared";
  ui.props.userId = "";
  assert.equal(ui.sortSwitch(), undefined);
  ui.unmount();
});

test("a failed save rolls back the optimistic preview and permits a retry", async () => {
  const ui = setup();
  const save = ui.customization.saveCategoryOrderIds;
  const pending = Promise.withResolvers();
  ui.customization.saveCategoryOrderIds = () => pending.promise;
  ui.hold("식비");
  ui.release(64);
  assert.deepEqual(ui.labels(), ["교통", "식비", "선물", "분류 추가"]);
  assert.equal(ui.button("분류 추가").props.disabled, true);
  assert.equal(ui.button("교통").props.onLongPress, undefined);
  pending.resolve(false);
  await tick();
  assert.match(ui.alerts.at(-1)[0], /저장하지 못했어요/);
  assert.deepEqual(ui.labels(), ["식비", "교통", "선물", "분류 추가"]);
  ui.customization.saveCategoryOrderIds = save;
  ui.hold("식비");
  ui.release(64);
  await tick();
  assert.deepEqual(ui.writes, [["1", "0", "2"]]);
  ui.unmount();
});

test("a normal tap selects, while an ordinary scroll or a drag back to the source never edits", () => {
  const ui = setup();
  ui.view().props.onTouchStart(touch());
  ui.button("교통").props.onPress();
  ui.release();
  assert.equal(ui.changes[0].id, "1");
  ui.view().props.onTouchStart(touch());
  ui.view().props.onTouchMove(touch(0, 150));
  ui.release(0, 150);
  assert.deepEqual(ui.locks, []);
  ui.hold("식비");
  ui.view().props.onTouchMove(touch(64, 0));
  ui.release();
  ui.button("식비").props.onPress();
  assert.equal(ui.changes.length, 1);
  assert.deepEqual(ui.alerts, []);
  assert.deepEqual(ui.writes, []);
  assert.deepEqual(ui.locks, [true, false]);
  ui.unmount();
});

test("a held tile owns the vertical swipe in both directions and releases it after each drop", async () => {
  const ui = setup();
  ui.view().props.onLayout({ nativeEvent: { layout: { width: 120 } } });
  const tiles = () =>
    nodes(ui.view())
      .filter((node) => node.type === "AnimatedView")
      .map(style);
  const stride = tiles()[2].top - tiles()[0].top;
  assert.ok(stride > 0);
  for (const dy of [stride, -stride]) {
    assert.equal(ui.view().props.onMoveShouldSetResponderCapture(), false);
    ui.hold("식비");
    const grid = ui.view().props;
    assert.equal(grid.onMoveShouldSetResponderCapture(), true);
    assert.equal(grid.onResponderTerminationRequest(), false);
    grid.onTouchMove(touch(0, dy));
    assert.equal(ui.locks.at(-1), true);
    ui.release(0, dy);
    await tick();
    assert.equal(grid.onResponderTerminationRequest(), true);
    assert.equal(grid.onMoveShouldSetResponderCapture(), false);
  }
  assert.deepEqual(ui.writes, [
    ["1", "2", "0"],
    ["0", "1", "2"],
  ]);
  assert.deepEqual(ui.locks, [true, false, true, false]);
  assert.deepEqual(ui.alerts, []);
  assert.deepEqual(ui.changes, []);
  ui.unmount();
});

test("cancellation, a second finger, rotation, a shared refresh and closing the sheet all release scrolling", () => {
  for (const cancel of [
    (ui) => ui.view().props.onTouchCancel(),
    (ui) => ui.view().props.onResponderTerminate(),
    (ui) => ui.view().props.onTouchStart(touch(10, 10, 2)),
    (ui) => ui.view().props.onLayout({ nativeEvent: { layout: { width: 700 } } }),
    (ui) => {
      ui.customization.categoryOrderIds = ["2", "0", "1"];
    },
    (ui) => {
      ui.props.disabled = true;
    },
    (ui) => ui.unmount(),
  ]) {
    const ui = setup();
    ui.hold("식비");
    ui.view().props.onTouchMove(touch(64));
    const release = ui.view().props.onTouchEnd;
    cancel(ui);
    if (ui.locks.length === 1) ui.render();
    release(touch(64, 0, 0));
    assert.deepEqual(ui.locks, [true, false]);
    assert.deepEqual(ui.writes, []);
    assert.deepEqual(ui.alerts, []);
  }
});

test("read-only, loading, saving and unscoped grids do not allow customization", () => {
  const ui = setup();
  for (const key of ["isLoadingCategories", "isSavingCategories", "disabled", "bookId"]) {
    if (key === "bookId") ui.props.bookId = null;
    else if (key === "disabled") ui.props.disabled = true;
    else ui.customization[key] = true;
    assert.equal(ui.button("분류 추가").props.disabled, true);
    assert.equal(ui.button("식비").props.onLongPress, undefined);
    assert.equal(ui.button("식비").props.accessibilityActions, undefined);
    ui.props.disabled = false;
    delete ui.customization[key];
  }
  ui.unmount();
});
