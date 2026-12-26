const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const { loadSettings, nodes, renderTree } = require("./settingsViews.cjs");

const load = modules();
const frequency = load("src/lib/categoryFrequency.ts");
const visibleMonth = new Date(2027, 0, 1);
const makeEntry = (id, categoryId, overrides) => ({
  id,
  categoryId,
  date: "2027-01-10",
  type: "expense",
  authorId: "me",
  ...overrides,
});

test("frequent ordering is off by default and local to the signed-in account", () => {
  const { appStorage } = load("src/lib/appStorage.ts");
  const enabled = (user) => frequency.prefersFrequentCategories(appStorage, user);
  assert.equal(enabled("me"), false);
  frequency.setFrequentCategories(appStorage, "me", true);
  assert.equal(enabled("me"), true);
  assert.equal(enabled("someone else"), false);
  frequency.setFrequentCategories(appStorage, "me", false);
  assert.equal(enabled("me"), false);
  assert.equal(
    frequency.prefersFrequentCategories(
      {
        getItem() {
          throw Error("offline");
        },
      },
      "me",
    ),
    false,
  );
});

test("only my author ID counts across the year boundary, regardless of the target member", () => {
  const entries = [
    makeEntry("mine", "food", { targetMemberId: "other" }),
    makeEntry("other", "fun", { authorId: "other", targetMemberId: "me" }),
    makeEntry("unknown", "fun", { authorId: undefined, targetMemberId: "me" }),
    makeEntry("old", "fun", { date: "2026-11-30" }),
    makeEntry("future", "fun", { date: "2027-02-01" }),
    makeEntry("previous", "food", { date: "2026-12-01" }),
    makeEntry("part1", "home", { date: "2026-12-26", installmentGroupId: "loan" }),
    makeEntry("part2", "home", { installmentGroupId: "loan" }),
    makeEntry("duplicate", "transport"),
    makeEntry("duplicate", "transport"),
    makeEntry("salary", "food", { type: "income" }),
    makeEntry("empty", ""),
  ];
  const history = { entries, visibleMonth };
  const mine = frequency.countCategoryUses(history, "me");
  assert.deepEqual(Object.fromEntries(mine.expense), { food: 2, home: 1, transport: 1 });
  assert.deepEqual(Object.fromEntries(mine.income), { food: 1 });
  assert.deepEqual(Object.fromEntries(frequency.countCategoryUses(history, "other").expense), {
    fun: 1,
  });
  assert.equal(frequency.countCategoryUses(history, "").expense.size, 0);
});

test("ties keep manual order and sorting never mutates or resurrects hidden categories", () => {
  const categories = Object.freeze(["unused", "b", "a", "custom"].map((id) => ({ id })));
  const counts = new Map([
    ["a", 1],
    ["b", 1],
    ["custom", 2],
    ["hidden", 10],
  ]);
  const displayed = frequency.orderByCategoryUse(categories, counts);
  assert.deepEqual(
    Array.from(displayed, (item) => item.id),
    ["custom", "b", "a", "unused"],
  );
  assert.equal(frequency.orderByCategoryUse(categories), categories);
  assert.equal(frequency.orderByCategoryUse(categories, new Map()), categories);
  assert.equal(categories[0].id, "unused");
});

test("the entry grid stays steady while open and refreshes on the next opening", () => {
  const { appStorage } = modules()("src/lib/appStorage.ts");
  const categories = ["food", "home", "hidden"].map((id) => ({ id, label: id }));
  const history = {
    visibleMonth,
    entries: [makeEntry("food", "food"), makeEntry("custom", "custom", { type: "income" })],
  };
  const customization = {
    categoryOrderIds: ["home", "food", "custom"],
    customCategories: [{ id: "custom", label: "custom" }],
    hiddenSystemCategoryIds: ["hidden"],
    systemCategoryIconOverrides: {},
    systemCategoryLabelOverrides: { food: "식사" },
  };
  function open() {
    const state = hooks();
    const component = loadSettings({
      react: { ...require("react"), ...state.react },
      "src/lib/appStorage.ts": { appStorage },
      "src/hooks/useCustomCategories.ts": { useCustomCategories: () => customization },
      "src/components/categorySelector/CategoryEditor.tsx": { CategoryEditor: "Editor" },
      "src/components/categorySelector/CategoryManageTile.tsx": { CategoryManageTile: "Tile" },
      "src/components/categorySelector/confirmCategoryDeletion.ts": {},
    })("src/components/CategorySelector.tsx");
    return (entryType = "expense") =>
      state.render(() => {
        const grid = component.CategorySelector({
          bookId: "active",
          userId: "me",
          categories,
          history,
          entryType,
          selectedCategoryId: "food",
        });
        const tiles = nodes(renderTree(grid)).filter((node) => node.type === "Tile");
        assert.equal(tiles.find((tile) => tile.props.isSelected).props.category.id, "food");
        assert.ok(tiles.every((tile) => tile.props.variant === "entry"));
        return tiles.map((tile) => tile.props.category.label);
      });
  }
  const manual = ["home", "식사", "custom"];
  assert.deepEqual(open()(), manual);
  frequency.setFrequentCategories(appStorage, "me", true);
  const current = open();
  assert.deepEqual(current(), ["식사", "home", "custom"]);
  assert.deepEqual(current("income"), ["custom", "home", "식사"]);
  history.entries.push(makeEntry("one", "custom"), makeEntry("two", "custom"));
  assert.deepEqual(current(), ["식사", "home", "custom"]);
  assert.deepEqual(open()(), ["custom", "식사", "home"]);
  frequency.setFrequentCategories(appStorage, "me", false);
  assert.deepEqual(open()(), manual);
});
