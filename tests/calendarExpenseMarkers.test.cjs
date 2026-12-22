const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");

const load = modules();
const { collectDailyExpenses, buildMonthHeatmap } = load("src/utils/calendarHeatmap.ts");
const { getYearGrid } = load("src/utils/yearCalendar.ts");

const selectHighExpenseDays = (totals) => buildMonthHeatmap(totals, "highlight").keys();

test("only the three highest positive daily expenses qualify, with earlier dates winning ties", () => {
  const days = (...amounts) =>
    Array.from(selectHighExpenseDays(new Map(amounts.map((amount, index) => [index + 1, amount]))));
  assert.deepEqual(days(0, -1, Number.NaN, Infinity), []);
  assert.deepEqual(days(700, 0, 700), [1, 3]);
  assert.deepEqual(days(6000, 2000, 6000, 8000, 6000, 7000), [4, 6, 1]);
  const reversed = new Map([
    [31, 10],
    [20, 10],
    [6, 10],
    [5, 10],
  ]);
  assert.deepEqual(Array.from(selectHighExpenseDays(reversed)), [5, 6, 20]);
  assert.deepEqual(days(...Array.from({ length: 31 }, (_, i) => i + 1)), [31, 30, 29]);
});

test("only the displayed month's expenses count, regardless of income and net balance", () => {
  const day = (dayNumber, expense, income = 0, isCurrentMonth = true) => ({
    dayNumber,
    expense,
    income,
    balance: income - expense,
    isCurrentMonth,
  });
  const totals = collectDailyExpenses([
    day("31", 500000, 0, false),
    day("1", 0, 3000000),
    day("2", 9000, 150000),
    day("3", 8000),
    day("10", 4000),
    day("15", 7000),
    day("1", 190000, 0, false),
  ]);
  assert.deepEqual(Array.from(selectHighExpenseDays(totals)), [2, 3, 15]);
  assert.deepEqual(Array.from(buildMonthHeatmap(totals, "background").keys()), [2, 3, 10, 15]);
  assert.equal(buildMonthHeatmap(totals, "off").size, 0);
});

test("background ranks distinct daily totals within each month and keeps ties together", () => {
  const levels = (...amounts) =>
    Array.from(buildMonthHeatmap(new Map(amounts.entries()), "background").values());
  assert.deepEqual(levels(0, -1, Number.NaN, Infinity), []);
  assert.deepEqual(levels(10, 10), [5, 5]);
  assert.deepEqual(levels(20, 10), [5, 1]);
  assert.deepEqual(levels(120, 10, 20, 20, 0), [5, 1, 3, 3]);
  assert.deepEqual(levels(50, 20, 10, 30, 40, 50), [5, 2, 1, 3, 4, 5]);
  const sorted = levels(...Array.from({ length: 22 }, (_, index) => index + 1));
  assert.deepEqual(sorted, [1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 4, 4, 5]);
});

test("annual day labels and today's badge remain centered across phones, tablets and landscape", () => {
  for (const [width, height] of [
    [320, 568],
    [390, 620],
    [390, 756],
    [844, 390],
    [1024, 1366],
  ]) {
    const { cells, marker, dayText } = getYearGrid({ width, height, x: 0, y: 0 }, 1);
    assert.equal(marker.width, marker.height);
    assert.ok(marker.width <= cells[0].width && marker.height <= cells[0].height);
    assert.ok(marker.width >= dayText.fontSize * 1.3);
    assert.equal(dayText.lineHeight, Math.round(cells[0].height));
  }
});
