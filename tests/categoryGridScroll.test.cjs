const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const load = modules();
const { resolveCategoryDropIndex, categoryPreviewSlot, resolveCategoryGridMetrics } =
  load("src/lib/categoryGrid.ts");
const { CATEGORY_PICKER_MIN_CELL_SIZE, CATEGORY_GRID_GAP } = load(
  "src/constants/categorySelector.ts",
);

test("entry categories fit narrow sheets without crowding adjacent labels", () => {
  for (const [width, expectedColumns] of [
    [288, 5],
    [343, 6],
    [358, 6],
    [704, 11],
  ]) {
    const { columns, cellSize } = resolveCategoryGridMetrics(width, CATEGORY_PICKER_MIN_CELL_SIZE);
    assert.equal(columns, expectedColumns);
    assert.ok(cellSize >= CATEGORY_PICKER_MIN_CELL_SIZE);
    assert.equal(cellSize * columns + (columns - 1) * CATEGORY_GRID_GAP, width);
  }
  assert.equal(resolveCategoryGridMetrics(288).columns, 6);
});

test("drop targets follow the actual grid across rows and never include the plus tile", () => {
  for (const width of [288, 343, 704]) {
    const metrics = resolveCategoryGridMetrics(width, CATEGORY_PICKER_MIN_CELL_SIZE);
    const step = metrics.cellSize + CATEGORY_GRID_GAP;
    const { columns } = metrics;
    const target = (from, dx, dy, count = columns * 2 + 2) =>
      resolveCategoryDropIndex(from, { x: dx * step, y: dy * step }, metrics, count);
    assert.equal(target(0, 0.49, 0), 0);
    assert.equal(target(0, 0.51, 0), 1);
    assert.equal(target(columns - 1, 1 - columns, 1), columns);
    assert.equal(target(columns + 2, -2, -1), 0);
    assert.equal(target(2, 0, 2), columns * 2 + 1);
    assert.equal(target(1, -2, 1), 1);
    assert.equal(target(1, 0, 3), 1);
    assert.equal(target(0, 1, 0, 1), 0);
  }
});

test("every preview matches the saved order while keeping the touched tile mounted", () => {
  const ids = Array.from({ length: 24 }, (_, i) => i);
  for (const from of ids) {
    for (const to of ids) {
      const preview = [];
      for (const i of ids) {
        const slot = categoryPreviewSlot(i, from, to);
        if (i === from) assert.equal(slot, from);
        preview[i === from ? to : slot] = i;
      }
      const expected = [...ids];
      expected.splice(from, 1);
      expected.splice(to, 0, from);
      assert.deepEqual(preview, expected);
    }
  }
});
