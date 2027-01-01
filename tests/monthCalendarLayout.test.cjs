const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules, entry } = require("./annualReportHelpers.cjs");

const jsx = (type, props) => {
  if (type === "Fragment") return props.children[0];
  return typeof type === "function" ? type(props) : props.children;
};
const load = modules({
  react: { ...hooks().react, memo: (component) => component },
  "react/jsx-runtime": { jsx, jsxs: jsx, Fragment: "Fragment" },
  "react-native": {
    useWindowDimensions: () => ({ fontScale: 1 }),
    StyleSheet: { create: (styles) => styles, hairlineWidth: 0.5 },
  },
  "../contexts/ExpenseTextColorContext": { useExpenseTextColor: () => ({}) },
  "src/components/monthCalendarPager/calendarLayout.ts": undefined,
});
const { MonthCalendar } = load("src/components/MonthCalendar.tsx");
const { buildMonthlyLedger } = load("src/utils/calendar.ts");
const { resolveCalendarHeight } = load(
  "src/components/monthCalendarPager/monthCalendarPagerUtils.ts",
);
const layout = load("src/components/monthCalendarPager/calendarLayout.ts");

test("income stays on the first line and expenses stay on the second even without income", () => {
  const date = "2026-02-01";
  const { days } = buildMonthlyLedger(
    "2026-02",
    [
      entry("expense", { date }),
      entry("income", { date: "2026-02-02", type: "income" }),
      entry("both-in", { date: "2026-02-03", type: "income", amount: 200 }),
      entry("both-out", { date: "2026-02-03" }),
    ],
    date,
  );
  for (const heatmapMode of ["off", "highlight", "background"]) {
    const [week] = MonthCalendar({ days, selectedDate: date, heatmapMode });
    const firstDays = Array.from(week.slice(0, 4), ([, content]) => {
      const [[, header], lines] = content;
      return [header, ...lines.map((line) => line.trim())];
    });
    assert.deepEqual(firstDays, [
      ["1", "", "-100"],
      ["2", "+100", ""],
      ["3", "+200", "-100"],
      ["4", "", ""],
    ]);
  }
});

test("large daily totals keep won precision in both the grid and the screen reader label", () => {
  const date = "2026-02-01";
  const { days } = buildMonthlyLedger(
    "2026-02",
    [
      entry("income", { date, type: "income", amount: 1600000 }),
      entry("expense", { date, amount: 1179870 }),
    ],
    date,
  );
  const { calendarDayLabels } = load("src/components/monthCalendarPager/calendarDayLabels.ts");
  const labels = calendarDayLabels(days.find((day) => day.isoDate === date));
  assert.match(labels.accessibilityLabel, /총수입 1,600,000원, 총지출 1,179,870원/);
  const [week] = MonthCalendar({ days, selectedDate: date, heatmapMode: "background" });
  const [, [, lines]] = week[0];
  assert.deepEqual(Array.from(lines), ["+1,600,000", "-1,179,870"]);
});

test("four to six weeks reserve a consistent compact height and scale with the text", () => {
  const rowHeight = 48;
  for (const [month, weeks] of [
    ["2026-02", 4],
    ["2026-12", 5],
    ["2027-01", 6],
  ]) {
    const { days } = buildMonthlyLedger(month, [], `${month}-01`);
    const borders =
      layout.resolveCalendarWeekDividerHeight(weeks) + layout.CALENDAR_BOTTOM_BORDER_CLIP_PADDING;
    assert.equal(resolveCalendarHeight(days), Math.ceil(weeks * rowHeight + borders));
    assert.ok(resolveCalendarHeight(days, 1.3) > resolveCalendarHeight(days));
    assert.equal(resolveCalendarHeight(days, 2), resolveCalendarHeight(days, 1.3));
  }
});
