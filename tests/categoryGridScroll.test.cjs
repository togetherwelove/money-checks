const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const load = modules();
const { resolveCategoryGridScrollY, resolveCategoryGridMetrics } = load("src/lib/categoryGrid.ts");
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

test("moving a tile that remains visible preserves the user's scroll position", () => {
  assert.equal(resolveCategoryGridScrollY(6, 60, 4, 10, 200), 10);
});

test("wrapping forward to an offscreen row scrolls only enough to reveal the full tile", () => {
  assert.equal(resolveCategoryGridScrollY(12, 60, 4, 0, 200), 58);
});

test("moving backward above the viewport reveals the selected row", () => {
  assert.equal(resolveCategoryGridScrollY(11, 60, 4, 198, 200), 132);
});

test("a wider grid uses the new row positions when keeping the selected tile visible", () => {
  assert.equal(resolveCategoryGridScrollY(11, 60, 6, 132, 120), 66);
});

test("padded groups preserve visible tiles and reveal the entire bottom row", () => {
  assert.equal(resolveCategoryGridScrollY(0, 60, 4, 0, 200, 8), 0);
  assert.equal(resolveCategoryGridScrollY(6, 60, 4, 10, 200, 8), 10);
  assert.equal(resolveCategoryGridScrollY(12, 60, 4, 0, 200, 8), 74);
  assert.equal(resolveCategoryGridScrollY(0, 60, 4, 132, 120, 8), 0);
});
