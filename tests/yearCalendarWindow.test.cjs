const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");

const load = modules();
const { getYearGrid } = load("src/utils/yearCalendar.ts");
const { YearCalendarRange, YearCalendarUi } = load("src/constants/yearCalendar.ts");
const {
  createYearWindow,
  firstYearAround,
  monthPosition,
  updateYearPosition,
  windowStartAfterScroll,
  yearOffset,
} = load("src/utils/yearCalendarWindow.ts");
const gridFor = (height) => getYearGrid({ x: 0, y: 0, width: 390, height }, 11);
const near = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < 0.000001, `${actual} vs ${expected}`);

test("the initial seven years follow the calendar month, also at the four-digit boundaries", () => {
  assert.equal(YearCalendarUi.yearCount, 7);
  for (const height of [270, 680, 755.5]) {
    const grid = gridFor(height);
    for (const year of [1000, 1001, 1900, 2026, 2100, 9998, 9999]) {
      for (const index of [0, 5, 11]) {
        const position = monthPosition(grid, new Date(year, index, 1));
        const { first, contentOffset, visibleYear } = createYearWindow(grid, position);
        assert.equal(first, Math.min(9993, Math.max(1000, year - 3)));
        assert.equal(visibleYear, year);
        near(contentOffset.y, (year - first) * grid.contentHeight + grid.monthOffset(index));
        assert.ok(contentOffset.y <= 7 * grid.contentHeight - grid.viewport.height);
      }
    }
  }
});

test("only the largest share is selected and ties retain the visible year across both directions", () => {
  for (const height of [270, 472, 733, 755.5]) {
    const grid = gridFor(height);
    const first = firstYearAround(2028);
    const tie = (2029 - first) * grid.contentHeight - height / 2;
    const position = { year: 2028, fraction: 0 };
    for (const [delta, expected] of [
      [0, 2028],
      [0.25, 2029],
      [0, 2029],
      [-0.25, 2028],
    ]) {
      updateYearPosition(position, grid, first, tie + delta);
      assert.equal(position.year, expected);
      near(yearOffset(grid, first, position), tie + delta);
    }
  }
});

test("the visible date stays at the same pixel while the window rolls in both directions", () => {
  const grid = gridFor(680);
  let first = firstYearAround(2026);
  const position = { year: 2026, fraction: 0 };
  let expected = 2026;
  for (const step of [0.25, -0.25, 0.65, -0.65]) {
    for (let i = 0; i < 400; i++) {
      expected += step;
      const y = (expected - first) * grid.contentHeight;
      updateYearPosition(position, grid, first, y);
      const previous = first;
      first = windowStartAfterScroll(previous, position.year);
      const newY = yearOffset(grid, first, position);
      near(y - newY, (first - previous) * grid.contentHeight);
      near(position.year + position.fraction, expected);
      assert.ok(Math.abs(position.year - (first + 3)) <= 1);
    }
  }
  near(expected, 2026);
});

test("rubber banding never generates a year outside ledger bounds", () => {
  const grid = gridFor(680);
  for (const [year, offset] of [
    [YearCalendarRange.first, -680],
    [YearCalendarRange.last, 680 * 8],
  ]) {
    const position = { year, fraction: 0 };
    const first = firstYearAround(year);
    updateYearPosition(position, grid, first, offset);
    assert.equal(position.year, year);
    assert.equal(position.fraction, 0);
    assert.equal(windowStartAfterScroll(first, year), first);
  }
});
