const assert = require("node:assert/strict");
const test = require("node:test");
const { createClient } = require("@supabase/supabase-js");
const { entry, hooks, modules } = require("./annualReportHelpers.cjs");
const { appThemeMock } = require("./themeTestMocks.cjs");

const jsx = (type, props) => ({ type, props });
const style = (styles) => Object.assign({}, ...[styles].flat());

test("yearly queries stay within the ledger and year, and combine daily expenses across pages", async () => {
  const requests = [];
  const load = modules({
    "src/lib/supabase.ts": {
      supabase: createClient("https://example.invalid", "test", {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        global: {
          fetch: async (url) => {
            const params = new URL(url).searchParams;
            requests.push(params);
            const cursor = Number(params.get("id")?.slice(3) ?? 0);
            const limit = Number(params.get("limit"));
            assert.ok(requests.length <= 3);
            return Response.json(rows.slice(cursor, cursor + limit));
          },
        },
      }),
    },
  });
  const { fetchYearHeatmap } = load("src/lib/yearCalendarExpenses.ts");
  const { calendarHeatmapPageSize: size } = load(
    "src/constants/ledgerQueries.ts",
  ).LedgerQueryConfig;
  const rows = Array.from({ length: size * 2 }, (_, i) => ({
    id: String(i + 1),
    occurred_on: "2028-02-29",
    amount: 1,
  }));
  rows.push(
    { id: "tie", occurred_on: "2028-02-04", amount: size * 2 },
    { id: "low", occurred_on: "2028-02-01", amount: 1 },
    { id: "only", occurred_on: "2028-12-31", amount: 1 },
  );
  const levels = await fetchYearHeatmap("shared", 2028, new AbortController().signal);
  assert.equal(requests.length, 3);
  assert.deepEqual(
    requests.map((params) => params.get("id")),
    [null, `gt.${size}`, `gt.${size * 2}`],
  );
  for (const query of requests) {
    assert.equal(query.get("select"), "id,occurred_on,amount");
    assert.equal(query.get("book_id"), "eq.shared");
    assert.equal(query.get("entry_type"), "eq.expense");
    assert.deepEqual(query.getAll("occurred_on"), ["gte.2028-01-01", "lte.2028-12-31"]);
    assert.equal(query.get("order"), "id.asc");
  }
  assert.deepEqual(Object.fromEntries(levels.get("2028-02")), { 1: 1, 4: 10, 29: 10 });
  assert.equal(levels.get("2028-12").get(31), 10);
  assert.equal(levels.has("2028-01"), false);
});

test("the heatmap uses cached months, cancels stale reads and never leaks another ledger's colors", async () => {
  const state = hooks();
  const requests = [];
  const warnings = [];
  const load = modules({
    react: state.react,
    "src/lib/logAppError.ts": { logAppError: (scope) => warnings.push(scope) },
    "src/lib/yearCalendarExpenses.ts": {
      fetchYearHeatmap: (bookId, year, signal) =>
        new Promise((resolve, reject) => requests.push({ bookId, year, signal, resolve, reject })),
    },
  });
  const { useYearCalendarHeatmap } = load("src/hooks/useYearCalendarHeatmap.ts");
  const render = (source, visible = true) =>
    state.render(() => useYearCalendarHeatmap(2028, source, visible));
  const first = { bookId: "first", preview: new Map() };
  const second = { bookId: "second", preview: new Map() };
  assert.equal(render(null), undefined);
  assert.equal(render(first, false), first.preview);
  assert.equal(requests.length, 0);
  assert.equal(render(first), first.preview);
  assert.equal(render(second), second.preview);
  assert.ok(requests[0].signal.aborted);
  requests[0].resolve(new Map());
  const complete = new Map([["2028-05", new Map([[1, 1]])]]);
  requests[1].resolve(complete);
  await new Promise(setImmediate);
  assert.equal(render(second), complete);
  render(second, false);
  assert.equal(render(second), complete);
  assert.equal(requests.length, 2);
  const edited = { ...second, preview: new Map() };
  assert.equal(render(edited), edited.preview);
  requests[2].reject(new Error("offline"));
  await new Promise(setImmediate);
  assert.deepEqual(warnings, ["YearCalendar"]);
  assert.equal(render(edited), edited.preview);
  render(edited, false);
  render(edited);
  state.unmount();
  assert.ok(requests[3].signal.aborted);
});

for (const theme of ["light", "dark"]) {
  test(`${theme} monthly and annual days share expense colors, with the solid today marker above them`, () => {
    const state = hooks();
    const load = modules({
      react: { ...state.react, memo: (component) => component },
      "react/jsx-runtime": { jsx, jsxs: jsx },
      "react-native": {
        View: "View",
        Text: "Text",
        Pressable: "Button",
        StyleSheet: { create: (s) => s },
      },
      "src/lib/appTheme.ts": { ...appThemeMock, getAppColorScheme: () => theme },
      "../contexts/ExpenseTextColorContext": { useExpenseTextColor: () => ({}) },
      "src/components/monthCalendarPager/calendarLayout.ts": undefined,
    });
    const { MonthCalendar } = load("src/components/MonthCalendar.tsx");
    const { YearCalendarSection } = load("src/components/homeScreen/YearCalendarSection.tsx");
    const { buildMonthlyLedger } = load("src/utils/calendar.ts");
    const { getYearGrid } = load("src/utils/yearCalendar.ts");
    const { rankDailyExpenses } = load("src/utils/calendarHeatmap.ts");
    const { getAppHeatmapColors, getAppColors } = load("src/constants/colors.ts");
    const { days } = buildMonthlyLedger(
      "2028-02",
      [
        entry("last month", { date: "2028-01-31", amount: 9000 }),
        entry("income", { date: "2028-02-01", type: "income", amount: 10000 }),
        entry("small", { date: "2028-02-02", amount: 10 }),
        entry("first", { date: "2028-02-03", amount: 20 }),
        entry("second", { date: "2028-02-03", amount: 30 }),
        entry("large", { date: "2028-02-29", amount: 100 }),
      ],
      "2028-02-29",
    );
    const monthly = MonthCalendar({ days, selectedDate: "2028-02-03", isHeatmapEnabled: true });
    const colors = new Map();
    for (const week of monthly.props.children.props.children) {
      for (const {
        props: { children: cell },
      } of week.props.children) {
        if (!cell.props.day.isCurrentMonth) continue;
        colors.set(
          Number(cell.props.day.dayNumber),
          style(cell.type(cell.props).props.style).backgroundColor,
        );
      }
    }
    const palette = getAppHeatmapColors().expense;
    assert.equal(colors.get(1), undefined);
    assert.equal(colors.get(2), palette[0]);
    assert.equal(colors.get(3), palette[4]);
    assert.equal(colors.get(29), palette.at(-1));
    const levels = rankDailyExpenses(
      new Map([
        [2, 10],
        [3, 50],
        [29, 100],
      ]),
    );
    const props = {
      grid: getYearGrid({ width: 390, height: 756, x: 0, y: 0 }, 1),
      today: new Date(2028, 1, 29),
      year: 2028,
      heatmap: new Map([["2028-02", levels]]),
    };
    const section = state.render(() => YearCalendarSection(props));
    const { calendarToday, text, screenBackground } = getAppColors();
    const yearColor = (view) => style(view.props.children[0].props.children.props.style).color;
    const monthColor = (tile) => style(tile.type(tile.props).props.children[0].props.style).color;
    const [jan, feb] = section.props.children[1];
    assert.equal(jan.props.heatmap, undefined);
    assert.equal(yearColor(section), calendarToday);
    assert.equal(monthColor(jan), text);
    assert.equal(monthColor(feb), calendarToday);
    const [, marker, dates] = feb.type(feb.props).props.children;
    assert.equal(style(marker.props.children.props.style).backgroundColor, calendarToday);
    assert.equal(style(marker.props.style).backgroundColor, colors.get(29));
    for (const { props: day } of dates) {
      assert.equal(style(day.style).color, day.children === 29 ? screenBackground : text);
      if (day.children !== 29)
        assert.equal(style(day.style).backgroundColor, colors.get(day.children));
    }
    const off = state.render(() => YearCalendarSection({ ...props, heatmap: null }));
    assert.equal(off.props.children[1][1].props.heatmap, undefined);
    assert.equal(yearColor(off), calendarToday);
    assert.equal(monthColor(off.props.children[1][1]), calendarToday);
    const next = state.render(() => YearCalendarSection({ ...props, year: 2029 }));
    assert.equal(yearColor(next), text);
    assert.equal(monthColor(next.props.children[1][1]), text);
    state.unmount();
  });
}
