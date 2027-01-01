const assert = require("node:assert/strict");
const test = require("node:test");
const { createClient } = require("@supabase/supabase-js");
const { entry, hooks, modules } = require("./annualReportHelpers.cjs");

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
    { id: "other", occurred_on: "2028-02-05", amount: size + 1 },
    { id: "next", occurred_on: "2028-02-01", amount: size },
    { id: "only", occurred_on: "2028-12-31", amount: 1 },
  );
  const months = await fetchYearHeatmap("shared", 2028, new AbortController().signal);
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
  const { buildMonthHeatmap } = load("src/utils/calendarHeatmap.ts");
  const feb = months.get("2028-02");
  assert.equal(feb.get(29), size * 2);
  assert.deepEqual(Array.from(buildMonthHeatmap(feb, "highlight").keys()), [4, 29, 5]);
  assert.deepEqual(Array.from(buildMonthHeatmap(feb, "background").values()), [5, 5, 3, 1]);
  assert.deepEqual(Array.from(months.get("2028-12").keys()), [31]);
  assert.equal(buildMonthHeatmap(months.get("2028-12"), "background").get(31), 5);
  assert.equal(months.has("2028-01"), false);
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
  const complete = new Map([["2028-05", new Map([[1, 100]])]]);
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

function calendarFixture(theme, heatmapMode = "highlight") {
  const state = hooks();
  const load = modules({
    react: { ...state.react, memo: (component) => component },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Button",
      useWindowDimensions: () => ({ fontScale: 1 }),
      Appearance: { getColorScheme: () => theme },
      StyleSheet: { create: (s) => s, hairlineWidth: 0.5 },
    },
    "src/lib/appTheme.ts": undefined,
    "src/lib/appStorage.ts": { appStorage: { getItem: () => null } },
    "src/hooks/useAppTheme.ts": { useAppTheme: () => theme },
    "../contexts/ExpenseTextColorContext": { useExpenseTextColor: () => expenseColor },
    "src/components/monthCalendarPager/calendarLayout.ts": undefined,
  });
  const { MonthCalendar } = load("src/components/MonthCalendar.tsx");
  const { buildMonthlyLedger } = load("src/utils/calendar.ts");
  const { getAppColors } = load("src/constants/colors.ts");
  const colors = getAppColors();
  const expenseColor = { mode: "default-text", textStyle: { color: colors.text } };
  const { days } = buildMonthlyLedger(
    "2028-02",
    [
      entry("last month", { date: "2028-01-31", amount: 9000 }),
      entry("income", { date: "2028-02-01", type: "income", amount: 10000 }),
      entry("small", { date: "2028-02-02", amount: 10 }),
      entry("first", { date: "2028-02-03", amount: 20 }),
      entry("second", { date: "2028-02-03", amount: 30 }),
      entry("weekend", { date: "2028-02-05", amount: 100 }),
      entry("mixed", { date: "2028-02-05", type: "income", amount: 200 }),
      entry("large", { date: "2028-02-29", amount: 100 }),
    ],
    "2028-02-29",
  );
  const monthly = MonthCalendar({ days, selectedDate: "2028-02-03", heatmapMode });
  const cells = new Map();
  for (const week of monthly.props.children.props.children) {
    for (const {
      props: { children: cell },
    } of week.props.children) {
      if (!cell.props.day.isCurrentMonth) continue;
      cells.set(Number(cell.props.day.dayNumber), cell);
    }
  }
  const renderDay = (day, props) => {
    const cell = cells.get(day);
    return cell.type({ ...cell.props, ...props });
  };
  const inspect = (day, props) => {
    const cell = renderDay(day, props);
    const [selection, content] = cell.props.children;
    const [date, amounts] = content.props.children;
    const [badge, number] = date.props.children;
    const lines = amounts.type(amounts.props);
    const [income, expense] = lines.props.children.map((line) => {
      const rendered = line.type(line.props);
      if (rendered.type === "Text") return rendered;
      const visible = rendered.props.children[0];
      const { onLayout, ...display } = visible.props;
      assert.equal(typeof onLayout, "function");
      return { ...visible, props: display };
    });
    return {
      cell,
      selection,
      badge,
      date: number,
      dateSlot: date,
      income,
      expense,
      geometry: [cell, content, date, number, lines, income].map((node) => style(node.props.style)),
    };
  };
  return { state, load, colors, inspect, expenseColor, days };
}

for (const theme of ["light", "dark"]) {
  test(`${theme} background levels keep weekday, weekend, today and amount colors fixed`, () => {
    const { inspect, colors, state, load } = calendarFixture(theme, "background");
    const { CalendarHeatmapLevelCount } = load("src/constants/calendarHeatmap.ts");
    for (const day of [2, 5, 29]) {
      const first = inspect(day, { marker: 1 });
      for (let marker = 2; marker <= CalendarHeatmapLevelCount; marker++) {
        const view = inspect(day, { marker });
        assert.notEqual(
          style(view.cell.props.style).backgroundColor,
          style(first.cell.props.style).backgroundColor,
        );
        assert.equal(style(view.date.props.style).color, style(first.date.props.style).color);
        assert.equal(style(view.expense.props.style).color, colors.text);
        assert.equal(style(view.income.props.style).color, style(first.income.props.style).color);
      }
    }
    state.unmount();
  });

  test(`${theme} background selection keeps the brand color and only adds an inner line at levels 4 and 5`, () => {
    const { inspect, colors, state } = calendarFixture(theme, "background");
    for (const marker of [undefined, 1, 2, 3, 4, 5]) {
      for (const day of [5, 29]) {
        const regular = inspect(day, { marker, isSelected: false });
        const selected = inspect(day, { marker, isSelected: true });
        const { selection } = selected;
        assert.equal(regular.selection, null);
        assert.equal(selection.props.pointerEvents, "none");
        const edge = style(selection.props.style);
        assert.equal(edge.position, "absolute");
        assert.equal(edge.inset, -style(selected.cell.props.style).borderWidth);
        assert.equal(edge.borderWidth, 1.5);
        assert.equal(edge.borderColor, colors.primary);
        const inner = selection.props.children;
        if (marker >= 4) {
          assert.equal(style(inner.props.style).borderWidth, 0.75);
          assert.equal(style(inner.props.style).borderColor, colors.screenBackground);
        } else {
          assert.equal(inner, null);
        }
        assert.deepEqual(selected.cell.props.style, regular.cell.props.style);
        assert.deepEqual(selected.badge, regular.badge);
        assert.deepEqual(selected.dateSlot.props.style, regular.dateSlot.props.style);
        assert.deepEqual(selected.income.props, regular.income.props);
        assert.deepEqual(selected.expense.props, regular.expense.props);
      }
    }
    state.unmount();
  });

  test(`${theme} today badge fits one or two digits without moving the date or either amount`, () => {
    const { inspect, days, state } = calendarFixture(theme, "background");
    for (const day of days.filter((item) => item.isCurrentMonth)) {
      const key = Number(day.dayNumber);
      const regular = inspect(key, { day: { ...day, isToday: false } });
      assert.equal(regular.badge, null);
      for (const isSelected of [false, true]) {
        const view = inspect(key, { day: { ...day, isToday: true }, isSelected });
        const badge = style(view.badge.props.style);
        const label = style(view.date.props.style);
        const slot = style(view.dateSlot.props.style);
        const height = (Number.parseFloat(badge.height) / 100) * slot.minHeight;
        assert.equal(badge.position, "absolute");
        assert.equal(view.badge.props.pointerEvents, "none");
        assert.equal(slot.alignItems, "center");
        assert.equal(slot.justifyContent, "center");
        assert.equal(height, 18);
        assert.equal(height * badge.aspectRatio, key < 10 ? 18 : 28);
        assert.ok(badge.borderRadius >= height / 2);
        assert.equal(label.fontSize, 14);
        assert.equal(label.lineHeight, style(regular.date.props.style).lineHeight);
        assert.equal(label.backgroundColor, undefined);
        assert.deepEqual(view.dateSlot.props.style, regular.dateSlot.props.style);
        assert.deepEqual(view.income.props, regular.income.props);
        assert.deepEqual(view.expense.props, regular.expense.props);
      }
    }
    state.unmount();
  });

  test(`${theme} background uses the same daily totals and colors across month and year`, () => {
    const { state, load, inspect, colors, expenseColor, days } = calendarFixture(
      theme,
      "background",
    );
    const off = calendarFixture(theme, "off");
    const { CalendarHeatmapPalette } = load("src/constants/calendarHeatmapPalette.ts");
    const { collectDailyExpenses } = load("src/utils/calendarHeatmap.ts");
    const { YearCalendarSection } = load("src/components/homeScreen/YearCalendarSection.tsx");
    const { getYearGrid } = load("src/utils/yearCalendar.ts");
    const palette = CalendarHeatmapPalette[theme];
    const year = state.render(() =>
      YearCalendarSection({
        grid: getYearGrid({ width: 390, height: 756, x: 0, y: 0 }, 1),
        today: new Date(2028, 1, 29),
        year: 2028,
        heatmap: new Map([["2028-02", collectDailyExpenses(days)]]),
        heatmapMode: "background",
      }),
    );
    const feb = year.props.children[1][1];
    const [, today, dates] = feb.type(feb.props).props.children;
    const levels = new Map([
      [2, 1],
      [3, 3],
      [5, 5],
      [29, 5],
    ]);
    expenseColor.mode = "expense";
    const readOnly = inspect(5, { isReadOnlyDueToPlanLimit: true });
    assert.equal(style(readOnly.cell.props.style).opacity ?? 1, 1);
    assert.equal(style(readOnly.income.props.style).color, palette.levels.at(-1).income.color);
    const dimensions = (view) =>
      view.geometry.map(
        ({ color, borderColor, backgroundColor, opacity, overflow, ...rest }) => rest,
      );
    for (const date of dates) {
      const day = date.props.children;
      const month = inspect(day);
      const level = levels.get(day);
      const annual = day === 29 ? today : date;
      const background = style(month.cell.props.style).backgroundColor;
      const expected = dimensions(off.inspect(day));
      const [, , , number] = expected;
      if (day === 29) number.fontSize = 14;
      assert.deepEqual(dimensions(month), expected);
      assert.equal(style(annual.props.style).backgroundColor, background);
      if (!level) {
        assert.equal(background, undefined);
        assert.equal(month.cell.props.accessibilityHint, undefined);
        continue;
      }
      const tone = palette.levels[level - 1];
      assert.equal(background, tone.cell.backgroundColor);
      assert.equal(month.cell.props.accessibilityHint, `지출 ${level}단계`);
      if (day !== 29) assert.equal(style(date.props.style).color, colors.text);
      assert.equal(style(month.expense.props.style).color, tone.text.color);
      if (day === 3) assert.equal(style(month.selection.props.style).borderColor, colors.primary);
      if (day === 5) {
        assert.equal(style(month.date.props.style).color, tone.weekend.color);
        assert.equal(style(month.date.props.style).opacity, undefined);
        assert.equal(style(month.income.props.style).color, tone.income.color);
      }
      if (day === 29) {
        assert.equal(
          style(month.badge.props.style).backgroundColor,
          tone.todayBadge.backgroundColor,
        );
        assert.equal(
          style(today.props.children.props.style).backgroundColor,
          tone.todayBadge.backgroundColor,
        );
        assert.equal(style(date.props.style).backgroundColor, undefined);
        assert.equal(style(date.props.style).color, tone.todayText.color);
      }
    }
    state.unmount();
    off.state.unmount();
  });

  test(`${theme} highlights only the top three expense totals without moving the date or income`, () => {
    const { state, colors, inspect, expenseColor } = calendarFixture(theme);
    const off = calendarFixture(theme, "off");
    for (const day of [1, 2, 3, 4, 5, 29]) {
      const view = inspect(day);
      const plain = off.inspect(day);
      const highlighted = [3, 5, 29].includes(day);
      assert.deepEqual(view.geometry, plain.geometry);
      assert.equal(view.selection, null);
      assert.equal(plain.selection, null);
      assert.equal(view.badge, null);
      assert.equal(plain.badge, null);
      assert.equal(view.expense.props.children, plain.expense.props.children);
      assert.equal(view.income.props.children, plain.income.props.children);
      const regularStyle = style(plain.expense.props.style);
      const current = style(view.expense.props.style);
      assert.equal(regularStyle.backgroundColor, undefined);
      assert.equal(style(view.cell.props.style).backgroundColor, undefined);
      assert.equal(view.cell.props.accessibilityHint, highlighted ? "큰 지출 강조" : undefined);
      if (!highlighted) {
        assert.deepEqual(current, regularStyle);
        continue;
      }
      assert.equal(current.backgroundColor, colors.calendarExpenseHighlight);
      assert.equal(current.color, colors.onCalendarExpenseHighlight);
      assert.equal(current.lineHeight, regularStyle.lineHeight);
      assert.equal(current.fontSize, regularStyle.fontSize);
      assert.equal(current.paddingVertical, regularStyle.paddingVertical);
      assert.ok(!view.expense.props.adjustsFontSizeToFit);
      assert.equal(view.expense.props.allowFontScaling, false);
      assert.equal(view.expense.props.numberOfLines, 1);
    }
    assert.equal(inspect(3).expense.props.children, "-50");
    assert.equal(style(inspect(3).cell.props.style).borderColor, colors.primary);
    const weekend = style(inspect(5).date.props.style);
    assert.equal(weekend.color, theme === "light" ? colors.mutedText : colors.mutedStrongText);
    assert.equal(weekend.opacity ?? 1, 1);
    assert.equal(inspect(3).cell.props.accessibilityState.selected, true);
    assert.equal(inspect(5).cell.props.accessibilityState.selected, false);
    assert.match(inspect(5).cell.props.accessibilityLabel, /총수입 200원, 총지출 100원/);
    assert.match(inspect(29).cell.props.accessibilityLabel, /^오늘/);
    assert.equal(style(inspect(5).income.props.style).color, colors.income);
    assert.equal(style(inspect(29).date.props.style).color, colors.accent);
    assert.equal(style(inspect(2).expense.props.style).color, colors.text);
    expenseColor.mode = "expense";
    assert.equal(style(inspect(2).expense.props.style).color, colors.expense);
    assert.equal(style(inspect(5).expense.props.style).color, colors.onCalendarExpenseHighlight);
    const locked = inspect(5, { isReadOnlyDueToPlanLimit: true });
    assert.ok(style(locked.cell.props.style).opacity < 1);
    assert.equal(style(locked.income.props.style).color, colors.mutedText);
    assert.equal(style(locked.expense.props.style).color, colors.onCalendarExpenseHighlight);
    state.unmount();
    off.state.unmount();
  });

  test(`${theme} annual and monthly highlights agree and keep the current day visible`, () => {
    const { state, load, colors, inspect } = calendarFixture(theme);
    const { YearCalendarSection } = load("src/components/homeScreen/YearCalendarSection.tsx");
    const { getYearGrid } = load("src/utils/yearCalendar.ts");
    const { buildMonthHeatmap } = load("src/utils/calendarHeatmap.ts");
    const totals = new Map([
      [29, 100],
      [5, 100],
      [2, 10],
      [3, 50],
    ]);
    const days = buildMonthHeatmap(totals, "highlight");
    const props = {
      grid: getYearGrid({ width: 390, height: 756, x: 0, y: 0 }, 1),
      today: new Date(2028, 1, 29),
      year: 2028,
      heatmap: new Map([["2028-02", totals]]),
      heatmapMode: "highlight",
    };
    const render = (overrides) =>
      state.render(() => YearCalendarSection({ ...props, ...overrides }));
    const section = render();
    const { calendarToday, text, screenBackground, calendarExpenseHighlight } = colors;
    const yearColor = (view) => style(view.props.children[0].props.children.props.style).color;
    const monthColor = (tile) => style(tile.type(tile.props).props.children[0].props.style).color;
    const [jan, feb] = section.props.children[1];
    assert.equal(jan.props.heatmap, undefined);
    assert.equal(yearColor(section), calendarToday);
    assert.equal(monthColor(jan), text);
    assert.equal(monthColor(feb), calendarToday);
    const [, marker, dates] = feb.type(feb.props).props.children;
    assert.equal(style(marker.props.children.props.style).backgroundColor, calendarToday);
    const off = render({ heatmap: undefined });
    const plain = off.props.children[1][1];
    assert.equal(plain.props.heatmap, undefined);
    const [, plainMarker, plainDates] = plain.type(plain.props).props.children;
    assert.deepEqual(style(marker.props.style), style(plainMarker.props.style));
    for (const [index, date] of dates.entries()) {
      const day = date.props.children;
      const highlighted =
        style(inspect(day).expense.props.style).backgroundColor === calendarExpenseHighlight;
      assert.equal(days.has(day), highlighted);
      const label = style(date.props.style);
      const regular = style(plainDates[index].props.style);
      assert.equal(
        label.color,
        day === 29 ? screenBackground : highlighted ? calendarExpenseHighlight : text,
      );
      assert.equal(regular.color, day === 29 ? screenBackground : text);
      assert.equal(label.backgroundColor, undefined);
      for (const property of ["width", "height", "top", "left", "lineHeight", "fontSize"]) {
        assert.equal(label[property], regular[property]);
      }
    }
    const next = render({ year: 2029 });
    assert.equal(yearColor(next), text);
    assert.equal(monthColor(next.props.children[1][1]), text);
    state.unmount();
  });
}
