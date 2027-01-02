const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, currencyMock, hooks } = require("./annualReportHelpers.cjs");
const { renderTree } = require("./settingsViews.cjs");
const jsx = (type, props) => ({ type, props });
const nodes = (node) =>
  Array.isArray(node)
    ? node.flatMap(nodes)
    : node?.props
      ? [node, ...nodes(node.props.children)]
      : [];
const readText = (node) => {
  if (typeof node === "string") return node;
  if (Array.isArray(node)) return node.map(readText).join("");
  return node?.props ? readText(node.props.children) : "";
};
const controls = Object.fromEntries(
  [
    "Host",
    "List",
    "Divider",
    "Form",
    "Section",
    "Picker",
    "Toggle",
    "Text",
    "Image",
    "Button",
    "RNHostView",
    "VStack",
    "HStack",
    "Menu",
    "Spacer",
    "Chart",
  ].map((name) => [name, name]),
);
const chartState = hooks();
const controlMocks = {
  react: chartState.react,
  "src/components/AppFooterContentInset.tsx": { AppFooterContentInset: "Inset" },
  "src/components/monthlyInsights/MonthlyTrendLineChart.tsx": { MonthlyTrendLineChart: "Trend" },
  "src/components/monthlyInsights/TrendChartTooltip.tsx": { TrendChartTooltip: "Tooltip" },
  "src/components/monthlyInsights/ExpenseComparisonGraphic.tsx": {
    ExpenseComparisonGraphic: "ExpenseGraphic",
  },
  "@react-navigation/native": { useIsFocused: () => true },
  "src/components/AppIcons.tsx": { Feather: "Icon" },
  "react/jsx-runtime": { jsx, jsxs: jsx },
  "react-native": {
    Animated: { Text: "RNText", View: "View" },
    StyleSheet: { create: (value) => value },
    useWindowDimensions: () => ({ fontScale: 1 }),
    Text: "RNText",
    Pressable: "Pressable",
    Switch: "RNSwitch",
    View: "View",
    Platform: { Version: 26 },
    Keyboard: { dismiss() {} },
    Linking: {},
  },
  "@expo/ui/swift-ui": controls,
  "@react-navigation/bottom-tabs/unstable": {
    createNativeBottomTabNavigator: () => ({ Navigator: "Tabs", Screen: "Tab" }),
  },
  "src/app/SignedInStackNavigator.tsx": { SignedInStackNavigator: "Stack" },
  "react-native-svg": { __esModule: true, default: "Svg", Circle: "Circle", G: "G", Line: "Line" },
  "src/lib/currencyPreference.ts": currencyMock,
  "@expo/ui/swift-ui/modifiers": Object.fromEntries(
    [
      "accessibilityLabel",
      "accessibilityValue",
      "buttonStyle",
      "contentShape",
      "labelsHidden",
      "background",
      "listStyle",
      "listRowBackground",
      "scrollContentBackground",
      "listSectionSpacing",
      "fixedSize",
      "lineLimit",
      "multilineTextAlignment",
      "font",
      "foregroundStyle",
      "listRowInsets",
      "listRowSeparator",
      "padding",
      "cornerRadius",
      "frame",
      "pickerStyle",
      "tint",
      "disabled",
      "tag",
    ].map((name) => [name, (value) => ({ name, value })]),
  ),
  "src/components/appSettings/CalendarHeatmapSetting.tsx": { CalendarHeatmapSetting: "Heatmap" },
  "src/components/appSettings/SettingsMenuLinks.tsx": { SettingsMenuLinks: "SettingsLinks" },
  "src/components/accountScreen/NotificationThresholdField.tsx": {
    NotificationThresholdField: "Threshold",
  },
  "src/contexts/ExpenseTextColorContext.tsx": {
    useExpenseTextColor: () => ({ mode: "default", updateMode() {} }),
  },
};
controlMocks["@expo/ui/swift-ui/modifiers"].shapes = { rectangle: () => "rectangle" };
const load = modules(controlMocks);
const settingsState = hooks();
const iosLoad = modules(
  {
    ...controlMocks,
    react: { ...require("react"), ...settingsState.react },
    "react/jsx-runtime": require("react/jsx-runtime"),
  },
  {},
  "ios",
);

test("system symbols cover every selectable category icon without changing stored icon identifiers", () => {
  const { CATEGORY_ICON_PICKER_OPTIONS } = load("src/constants/categories.ts");
  const { SystemIcons } = load("src/constants/systemIcons.ts");
  for (const icon of CATEGORY_ICON_PICKER_OPTIONS) assert.ok(SystemIcons[icon], icon);
  assert.equal(SystemIcons["refresh-cw"], "arrow.clockwise");
});

test("native display settings preserve summary, base day and free expense highlighting", () => {
  const { AppSettingsScreen } = iosLoad("src/screens/AppSettingsScreen.tsx");
  const { AppSettingsCopy } = load("src/constants/appSettings.ts");
  const { CalendarSummaryModes } = load("src/constants/calendarSummary.ts");
  const calls = [];
  const props = {
    calendarSummaryMode: CalendarSummaryModes.selectedMonth,
    calendarSummaryBaseDay: 15,
    calendarHeatmapMode: "highlight",
    onChangeCalendarSummaryBaseDay: (day) => calls.push(["day", day]),
  };
  const render = () => settingsState.render(() => nodes(renderTree(AppSettingsScreen(props))));
  const all = render();
  for (const node of all) {
    if (node.type === "Text" || node.type === "RNText") continue;
    const children = [node.props.children].flat(Infinity);
    assert.equal(
      children.some((child) => typeof child === "string" || typeof child === "number"),
      false,
      `Raw text under ${node.type} crashes the native renderer`,
    );
  }

  assert.equal(all[1].type, "List");
  assert.equal(
    all[1].props.modifiers.find((m) => m.name === "scrollContentBackground").value,
    "hidden",
  );
  const isDay = (node) =>
    node.type === "Picker" && node.props.label === AppSettingsCopy.summaryBaseDayTitle;
  const day = all.find(isDay);
  assert.equal(day.props.selection, 15);
  day.props.onSelectionChange(0);
  day.props.onSelectionChange(32);
  day.props.onSelectionChange(31);
  props.calendarSummaryMode = CalendarSummaryModes.monthly;
  assert.equal(render().some(isDay), false);
  const heatmap = all.find((node) => node.type === "Heatmap");
  assert.equal("isPlusActive" in heatmap.props, false);
  assert.equal(heatmap.props.mode, "highlight");
  assert.equal(
    all.some((node) => node.type === "Toggle"),
    false,
  );
  assert.deepEqual(calls, [["day", 31]]);
});

test("native notification detail preserves grouped preference actions after leaving display settings", () => {
  const { NotificationSettingsScreen } = iosLoad("src/screens/NotificationSettingsScreen.tsx");
  const events = ["member-added", "entry-added"],
    calls = [];
  const all = nodes(
    renderTree(
      NotificationSettingsScreen({
        screenTitle: null,
        showNotificationSettings: true,
        notificationPermissionState: "granted",
        notificationPermissionLabel: "Granted",
        notificationPreferenceGroups: [
          {
            id: "group",
            title: "Group",
            items: [{ type: "grouped", eventTypes: events, enabled: true, label: "Notify" }],
          },
        ],
        onToggleNotificationPreference: (types, enabled) => calls.push([types, enabled]),
      }),
    ),
  );
  all.find((node) => node.type === "Toggle").props.onIsOnChange(false);
  assert.deepEqual(calls, [[events, false]]);
});

test("reports start with the trend or the expense breakdown without a totals card", () => {
  const { MonthlyInsightsSection } = load("src/components/MonthlyInsightsSection.tsx");
  const { MonthlyCashflowSummary } = load(
    "src/components/monthlyInsights/MonthlyCashflowSummary.tsx",
  );
  const insights = {
    comparisonBasis: "month",
    expenseComparison: { currentAmount: 100 },
    incomeComparison: { currentAmount: 400 },
  };
  const sections = (scope) =>
    nodes(MonthlyInsightsSection({ insights, scope }))
      .filter(({ type }) => type && type !== "View")
      .map(({ type, props }) => props.entryType ?? type);

  assert.deepEqual(sections("periodic"), ["Trend", MonthlyCashflowSummary, "expense", "income"]);
  assert.deepEqual(sections("all"), ["expense", "income"]);
});

test("the report compares spending with the prior period", () => {
  const state = hooks();
  const loadSummary = modules({ ...controlMocks, react: state.react });
  const { MonthlyCashflowSummary } = loadSummary(
    "src/components/monthlyInsights/MonthlyCashflowSummary.tsx",
  );
  const summary = (props) => state.render(() => MonthlyCashflowSummary(props));
  const dailyComparison = { current: [], previous: [] };
  const render = (expense, previousPeriod) =>
    summary({
      expense,
      previousPeriod,
      dailyExpenseComparison: dailyComparison,
    });
  const decreased = {
    currentAmount: 100,
    previousAmount: 160,
    deltaAmount: 60,
    direction: "decrease",
  };
  const staticCard = render(decreased, "지난달");
  assert.equal(staticCard.type, "View");
  const [comparison, footer] = staticCard.props.children.props.children;
  assert.equal(readText(comparison), "지난달보다\n60원 덜 썼어요.");
  assert.equal(comparison.props.style.flexDirection, "row");
  const [copy, graph] = comparison.props.children;
  const sentence = copy.props.children;
  const [legend, hint] = footer.props.children;
  assert.equal(hint, null);
  assert.equal(sentence.props.style.textAlign, "left");
  assert.equal(legend.props.previousPeriod, "지난달");
  assert.equal(graph.props.comparison, dailyComparison);
  assert.match(
    readText(render({ ...decreased, currentAmount: 220, direction: "increase" }, "이전 기간")),
    /이전 기간보다\n60원 더 썼어요/,
  );
  assert.equal(
    readText(
      render({ ...decreased, currentAmount: 160, deltaAmount: 0, direction: "same" }, "지난달"),
    ),
    "지난달과 같아요.",
  );
  assert.equal(
    readText(render({ ...decreased, previousAmount: 0, direction: "increase" }, "지난달")),
    "지난달 지출이 없어요.",
  );
  assert.equal(render(decreased), null);
  const future = summary({
    expense: decreased,
    previousPeriod: "지난달",
    dailyExpenseComparison: {
      current: [{ date: "2099-02-01", amount: 100 }],
      previous: [{ date: "2099-01-31", amount: 160 }],
    },
  });
  assert.equal(readText(future), "기간이 시작되면 비교해요.");
  const { addDays, toIsoDate } = load("src/utils/calendar.ts");
  const today = new Date();
  const inProgress = (previousPeriod, previousAmount) =>
    summary({
      expense: { ...decreased, currentAmount: 500, previousAmount },
      previousPeriod,
      dailyExpenseComparison: {
        current: [
          { date: toIsoDate(today), amount: 100 },
          { date: toIsoDate(addDays(today, 1)), amount: 500 },
        ],
        previous: [{ date: toIsoDate(addDays(today, -1)), amount: previousAmount }],
      },
    });
  assert.equal(readText(inProgress("지난달", 160)), "지난달보다\n60원 덜 썼어요.");
  assert.equal(readText(inProgress("이전 기간", 100)), "이전 기간과 같아요.");
  assert.equal(readText(inProgress("지난달", 0)), "지난달 지출이 없어요.");
  state.unmount();
});

test("the spending legend below the comparison uses the same distinct colors as its graph", () => {
  const { ExpenseComparisonLegend } = load(
    "src/components/monthlyInsights/ExpenseComparisonLegend.tsx",
  );
  const { getExpenseComparisonColors } = load("src/constants/monthlyInsightCharts.ts");
  const colors = getExpenseComparisonColors();
  const monthly = ExpenseComparisonLegend({
    previousPeriod: "지난달",
    comparison: {
      previous: [{ date: "2026-10-01", amount: 0 }],
      current: [{ date: "2026-11-01", amount: 0 }],
    },
  });
  assert.deepEqual(
    Array.from(monthly.props.children, (item) => item.props.children[1].props.children),
    ["10월", "11월"],
  );
  for (const [previousPeriod, currentPeriod] of [
    ["지난달", "이번달"],
    ["이전 기간", "이번 기간"],
  ]) {
    const [previous, current] = ExpenseComparisonLegend({ previousPeriod }).props.children;
    assert.equal(previous.props.children[1].props.children, previousPeriod);
    assert.equal(current.props.children[1].props.children, currentPeriod);
    assert.equal(previous.props.children[0].props.style[1].backgroundColor, colors.previous);
    assert.equal(current.props.children[0].props.style[1].backgroundColor, colors.current);
  }
  assert.notEqual(colors.previous, colors.current);
});

test("only the share list expands and each child opens its own filter", () => {
  chartState.unmount();
  const { MonthlyShareBreakdown } = load(
    "src/components/monthlyInsights/MonthlyShareBreakdown.tsx",
  );
  const categories = [
    { category: "의료", categoryId: "medical", amount: 152 },
    { category: "문화", categoryId: "culture", amount: 80 },
    { category: "식비", categoryId: "food", amount: 400 },
    { category: "선물", categoryId: "gift", amount: 50 },
    { category: "교통", categoryId: "transport", amount: 248 },
    { category: "쇼핑", categoryId: "shopping", amount: 40 },
    { category: "여행", categoryId: "travel", amount: 30 },
  ];
  const opened = [];
  const render = (categories, entryType = "expense") =>
    nodes(
      chartState.render(() =>
        MonthlyShareBreakdown({
          categories,
          members: [],
          entryType,
          onOpenCategories: (selected, type) =>
            opened.push([type, ...Array.from(selected, (item) => item.id)]),
        }),
      ),
    );
  const bars = (tree) =>
    tree.filter(
      (node) => node.props.accessibilityElementsHidden && node.props.style.flexDirection === "row",
    );
  const tree = render(categories);
  assert.equal(bars(tree).length, 1);
  assert.deepEqual(
    Array.from(bars(tree)[0].props.children, (segment) =>
      Math.round(segment.props.style.flex * 100),
    ),
    [40, 25, 15, 8, 5, 7],
  );
  assert.equal(
    new Set(
      Array.from(bars(tree)[0].props.children, (segment) => segment.props.style.backgroundColor),
    ).size,
    6,
  );
  const buttons = (tree) => tree.filter((node) => node.props.accessibilityRole === "button");
  const rows = buttons(tree);
  assert.equal(rows.length, 6);
  assert.ok(rows.every((row) => row.props.style.minHeight >= 44));
  assert.ok(
    rows
      .slice(0, 5)
      .every((row) =>
        nodes(row).some((child) => child.props.name === "chevron-right" && child.props.size === 18),
      ),
  );
  assert.equal(readText(rows[5]), "그 외70원 · 7%");
  assert.equal(rows[5].props.accessibilityState.expanded, false);
  assert.ok(nodes(rows[5]).some((node) => node.props.name === "chevron-down"));
  rows[0].props.onPress();
  rows[5].props.onPress();
  assert.deepEqual(opened, [["expense", "food"]]);
  const expanded = render(categories);
  const items = buttons(expanded);
  assert.equal(items[5].props.accessibilityState.expanded, true);
  assert.ok(nodes(items[5]).some((node) => node.props.name === "chevron-up"));
  assert.deepEqual(items.slice(6).map(readText), ["쇼핑40원 · 4%", "여행30원 · 3%"]);
  const percentage = (row) =>
    nodes(row).find((node) => node.type === "RNText" && String(node.props.children).endsWith("%"));
  const percentages = items.map(percentage);
  assert.deepEqual(
    percentages.map((node) => node.props.children),
    ["40%", "24.8%", "15.2%", "8%", "5%", "7%", "4%", "3%"],
  );
  const { width } = percentages[0].props.style;
  assert.ok(width > 0);
  for (const { props } of percentages) {
    assert.equal(props.style.width, width);
    assert.equal(props.style.textAlign, "right");
    assert.equal(props.style.flexShrink, 0);
    assert.equal(props.numberOfLines, 1);
  }
  assert.ok(items.slice(6).every((row) => row.props.style.minHeight >= 44));
  const segments = (tree) => Array.from(bars(tree)[0].props.children, (bar) => bar.props.style);
  assert.deepEqual(segments(expanded), segments(tree));
  items[6].props.onPress();
  items[7].props.onPress();
  bars(expanded)[0].props.children[5].props.onPress();
  items[5].props.onPress();
  assert.equal(buttons(render(categories)).length, 6);
  bars(tree)[0].props.children[1].props.onPress();
  const income = render([{ category: "월급", categoryId: "salary", amount: 100 }], "income");
  assert.equal(percentage(income).props.children, "100%");
  assert.equal(percentage(income).props.style.width, width);
  assert.equal(
    income.find((node) => node.props.accessibilityRole === "header").props.children,
    "수입 비중",
  );
  income.find((node) => node.props.accessibilityRole === "button").props.onPress();
  assert.deepEqual(opened, [
    ["expense", "food"],
    ["expense", "shopping"],
    ["expense", "travel"],
    ["expense", "shopping", "travel"],
    ["expense", "transport"],
    ["income", "salary"],
  ]);
  assert.equal(bars(render(categories.slice(0, 3)))[0].props.children.length, 3);
  assert.equal(bars(render([])).length, 0);
  chartState.unmount();
});

test("only positive rows count toward the limit and missing IDs never open a partial search", () => {
  const { monthlyShareBreakdown } = load("src/utils/monthlyShareBreakdown.ts");
  const categories = Array.from({ length: 5 }, (_, i) => ({
    category: "같은 분류명",
    categoryId: String(i),
    amount: 10 - i,
  }));
  const build = (...tail) => monthlyShareBreakdown([...categories, ...tail], [], false);
  const zero = { category: "미사용", categoryId: "zero", amount: 0 };
  const single = { category: "그 외", categoryId: "other", amount: 2 };
  const legacy = { category: "이전 분류", categoryId: "", amount: 1 };
  const exact = build(zero);
  assert.equal(exact.rows.length, 5);
  assert.equal(exact.rows.at(-1).children, undefined);
  const one = build(zero, single).rows.at(-1);
  assert.equal(one.children.length, 1);
  assert.notEqual(one.key, one.children[0].key);
  assert.equal(one.filters[0].id, "other");
  const mixed = build(legacy, zero, single);
  const other = mixed.rows.at(-1);
  assert.equal(mixed.total, 43);
  assert.equal(other.amount, 3);
  assert.equal(other.filters.length, 0);
  assert.equal(other.children[0].filters[0].id, "other");
  assert.equal(other.children[1].filters.length, 0);
});

test("switching between members and categories resets the group and preserves filter IDs and period", () => {
  const state = hooks();
  const loadReport = modules({ ...controlMocks, react: state.react });
  const { ChartMonthPageContent } = loadReport(
    "src/components/chartScreen/ChartMonthPageContent.tsx",
  );
  const { MonthlyInsightsSection } = loadReport("src/components/MonthlyInsightsSection.tsx");
  const { MonthlyShareBreakdown } = loadReport(
    "src/components/monthlyInsights/MonthlyShareBreakdown.tsx",
  );
  const dateRange = { startDate: "2026-11-21", endDate: "2026-12-20" };
  const members = Array.from({ length: 7 }, (_, i) => ({
    memberKey: `id:${i}`,
    memberName: "가족",
    amount: 7 - i,
  }));
  const opened = [];
  const page = ChartMonthPageContent({
    month: {
      dateRange,
      monthlyInsights: {
        incomeComparison: { currentAmount: 28 },
        expenseComparison: { currentAmount: 28 },
        memberIncomes: members,
        memberExpenses: members,
        categoryExpenses: [],
        categoryIncomes: members.map(({ amount }, i) => ({
          categoryId: `category:${i}`,
          category: "수당",
          amount,
        })),
      },
    },
    onOpenReportCategoryEntries: (...args) => opened.push(args),
  });
  const section = MonthlyInsightsSection(
    nodes(page).find((node) => node.type === MonthlyInsightsSection).props,
  );
  const props = nodes(section)
    .filter((node) => node.type === MonthlyShareBreakdown)
    .map((node) => node.props);
  const render = () => state.render(() => props.map((item) => nodes(MonthlyShareBreakdown(item))));
  const [expense, income] = render();
  const rows = (tree) => tree.filter((node) => node.props.accessibilityRole === "button");
  rows(income)[0].props.onPress();
  rows(income).at(-1).props.onPress();
  assert.equal(opened.length, 1);
  rows(render()[1])[6].props.onPress();
  income.find((node) => node.props.accessibilityElementsHidden).props.children[5].props.onPress();
  income.find((node) => node.type === "RNSwitch").props.onValueChange(false);
  const categories = rows(render()[1]);
  assert.equal(categories.length, 6);
  assert.equal(categories[5].props.accessibilityState.expanded, false);
  categories[5].props.onPress();
  rows(render()[1])[7].props.onPress();
  expense.find((node) => node.type === "RNSwitch").props.onValueChange(true);
  render()[0]
    .find((node) => node.props.accessibilityElementsHidden)
    .props.children[1].props.onPress();
  assert.deepEqual(
    opened.map(([categories, type, range, selected]) => {
      assert.equal(range, dateRange);
      if (categories.length) {
        assert.equal(selected, undefined);
        assert.equal(categories[0].label, "수당");
        return [type, ...categories.map((item) => item.id)];
      }
      assert.ok(selected.every((item) => item.label === "가족"));
      return [type, ...selected.map((item) => item.key)];
    }),
    [
      ["income", "id:0"],
      ["income", "id:5"],
      ["income", "id:5", "id:6"],
      ["income", "category:6"],
      ["expense", "id:1"],
    ],
  );
  state.unmount();
});

test("income defaults to member breakdown and share switches remain independent", () => {
  chartState.unmount();
  const { MonthlyShareBreakdown } = load(
    "src/components/monthlyInsights/MonthlyShareBreakdown.tsx",
  );
  const categories = [{ category: "식비", categoryId: "food", amount: 100 }];
  const members = [
    { memberKey: "one", memberName: "가족", amount: 70 },
    { memberKey: "two", memberName: "다른 구성원", amount: 30 },
  ];
  const render = () =>
    chartState
      .render(() => [
        MonthlyShareBreakdown({
          categories,
          members,
          entryType: "expense",
          onOpenCategories: () => assert.fail("member rows should not use a category filter"),
        }),
        MonthlyShareBreakdown({ categories, members, entryType: "income" }),
      ])
      .map(nodes);
  const hasText = (tree, value) =>
    tree.some((node) => node.type === "RNText" && node.props.children === value);
  const switchProps = (tree) => tree.find((node) => node.type === "RNSwitch").props;
  let [expense, income] = render();
  assert.equal(switchProps(expense).value, false);
  assert.equal(switchProps(income).value, true);
  assert.ok(hasText(income, "가족"));
  switchProps(income).onValueChange(false);
  switchProps(expense).onValueChange(true);
  [expense, income] = render();
  assert.equal(switchProps(expense).value, true);
  assert.equal(switchProps(income).value, false);
  assert.ok(hasText(expense, "가족"));
  const amount = expense.find((node) => node.props.children === "70원");
  const percentage = expense.find((node) => node.props.children === "70%");
  assert.equal(amount.props.style.textAlign, "right");
  assert.equal(amount.props.numberOfLines, 1);
  assert.ok(amount.props.style.fontSize > percentage.props.style.fontSize);
  assert.equal(amount.props.style.fontWeight, "700");
  assert.ok(hasText(income, "식비"));
  assert.ok(expense.every((node) => node.props.accessibilityRole !== "button"));
  switchProps(income).onValueChange(true);
  switchProps(expense).onValueChange(false);
  [expense, income] = render();
  assert.ok(hasText(expense, "식비"));
  assert.ok(hasText(income, "가족"));
  switchProps(income).onValueChange(false);
  render();
});

test("iOS trend preserves both series, monthly labels and proportional line positions", () => {
  const { MonthlyTrendLineChart } = load(
    "src/components/monthlyInsights/MonthlyTrendLineChart.ios.tsx",
  );
  const props = {
    trendMonths: [
      { key: "jan", monthLabel: "Jan", incomeAmount: 100, expenseAmount: 30 },
      { key: "feb", monthLabel: "Feb", incomeAmount: 200, expenseAmount: 50 },
    ],
  };
  const render = () => chartState.render(() => MonthlyTrendLineChart(props));
  const tree = render();
  const series = nodes(tree).filter(
    (node) => typeof node.type === "function" && "amountKey" in node.props,
  );
  assert.deepEqual(
    series.map((node) => node.props.amountKey),
    ["incomeAmount", "expenseAmount"],
  );
  assert.notEqual(series[0].props.color, series[1].props.color);
  const points = series.map((node) =>
    nodes(node.type(node.props)).filter((item) => item.type === "Circle"),
  );
  const lines = series.map((node) =>
    nodes(node.type(node.props)).filter((item) => item.type === "Line"),
  );
  assert.equal(points[0].length, 2);
  assert.equal(lines[0].length, 1);
  assert.equal(points[0][0].props.cx, "25%");
  assert.equal(points[0][1].props.cx, "75%");
  const height = load("src/constants/monthlyInsightCharts.ts").MonthlyInsightChartLayout
    .trendLineHeight;
  assert.equal((height - points[0][1].props.cy) / (height - points[0][0].props.cy), 2);
  assert.equal(lines[0][0].props.y1, points[0][0].props.cy);
  assert.equal(lines[0][0].props.y2, points[0][1].props.cy);
  assert.ok(nodes(tree).some((node) => node.props.children === "Jan"));
  assert.ok(nodes(tree).some((node) => node.props.children === "Feb"));
  const touchColumns = nodes(tree).filter((node) => node.type === "Pressable");
  assert.equal(touchColumns.length, 2);
  touchColumns[1].props.onPress();
  let selected = render();
  const tooltip = nodes(selected).find((node) => node.type === "Tooltip");
  assert.equal(tooltip.props.point.incomeAmount, 200);
  assert.equal(tooltip.props.point.expenseAmount, 50);
  assert.equal(
    nodes(selected).find(
      (node) => node.type === "Pressable" && node.props.accessibilityLabel === "Feb",
    ).props.accessibilityState.selected,
    true,
  );
  touchColumns[1].props.onPress();
  assert.equal(
    nodes(render()).some((node) => node.type === "Tooltip"),
    false,
  );
  chartState.unmount();
});

test("member menu keeps identity with duplicate names and does not replace a missing selection", () => {
  const { EntryTargetMemberSelector } = load("src/components/EntryTargetMemberSelector.ios.tsx");
  const members = [
    { userId: "a", displayName: "Same" },
    { userId: "b", displayName: "Same" },
  ];
  const selected = [];
  const tree = EntryTargetMemberSelector({
    members,
    selectedMemberId: "a",
    onSelectMember: (member) => selected.push(member),
  });
  const buttons = nodes(tree).filter((node) => node.type === "Button");
  assert.equal(buttons.length, 2);
  assert.equal(buttons[0].props.systemImage, "checkmark");
  assert.equal(buttons[1].props.systemImage, undefined);
  buttons[1].props.onPress();
  assert.deepEqual(selected, [members[1]]);
  const { EntryRegistrationCopy } = load("src/constants/entryRegistration.ts");
  const missing = EntryTargetMemberSelector({
    members,
    selectedMemberId: "missing",
    onSelectMember: (member) => selected.push(member),
  });
  assert.equal(missing.props.value, EntryRegistrationCopy.targetMemberPlaceholder);
  assert.equal(
    EntryTargetMemberSelector({ members: [], selectedMemberId: "missing", onSelectMember() {} }),
    null,
  );
  assert.deepEqual(selected, [members[1]]);
});

test("all footer destination icons have native symbol equivalents", () => {
  const { buildFooterTabs } = load("src/lib/footerTabs.ts");
  const { SystemIcons } = load("src/constants/systemIcons.ts");
  for (const tab of buildFooterTabs()) {
    assert.ok(SystemIcons[tab.activeIcon]);
    assert.ok(SystemIcons[tab.inactiveIcon]);
  }
});

test("additional info menus center the trailing value and chevron within the entire row", () => {
  const loadWithLargeText = modules({
    ...controlMocks,
    "react-native": {
      ...controlMocks["react-native"],
      useWindowDimensions: () => ({ fontScale: 2 }),
    },
  });
  const { NativeEntryDetailMenu } = loadWithLargeText(
    "src/components/entryComposer/NativeEntryDetailMenu.tsx",
  );
  const option = { type: "Button", props: { label: "Option" } };
  const value = "공동 가계부에서 사용하는 긴 구성원 이름";
  const tree = NativeEntryDetailMenu({ label: "대상 구성원", value, children: option });
  assert.equal(tree.props.children[0].type, "RNText");
  assert.equal(tree.props.children[0].props.children, "대상 구성원");
  assert.equal(tree.props.children[0].props.style.flexShrink, 0);
  const host = tree.props.children[1];
  assert.equal(tree.props.style.alignItems, "center");
  assert.equal(host.props.style.height, tree.props.style.minHeight);
  assert.equal(host.props.ignoreSafeArea, "all");
  assert.equal(host.props.style.flex, 1);
  assert.equal(host.props.alignment, "trailing");
  assert.equal(host.props.matchContents, undefined);
  const menu = nodes(host).find((node) => node.type === "Menu");
  assert.equal(menu.props.testID, "대상 구성원");
  const trigger = menu.props.label;
  assert.equal(trigger.type, "HStack");
  assert.equal(trigger.props.alignment, "center");
  const frame = trigger.props.modifiers.find((modifier) => modifier.name === "frame").value;
  assert.equal(frame.maxWidth, Infinity);
  assert.equal(frame.minHeight, host.props.style.height);
  assert.equal(frame.maxHeight, host.props.style.height);
  assert.equal(frame.alignment, "trailing");
  const [text, icon] = trigger.props.children;
  assert.equal(text.type, "Text");
  assert.equal(text.props.children, value);
  assert.equal(text.props.modifiers.find((item) => item.name === "lineLimit").value, 1);
  const { MenuDesign } = load("src/constants/menuDesign.ts");
  assert.equal(
    text.props.modifiers.find((item) => item.name === "font").value.size,
    MenuDesign.titleFontSize * tree.props.children[0].props.maxFontSizeMultiplier,
  );
  assert.equal(icon.type, "Image");
  assert.equal(icon.props.systemName, "chevron.down");
  const { AppSettingsUi } = load("src/constants/appSettings.ts");
  assert.equal(icon.props.size, AppSettingsUi.selectionChevronIconSize);
  assert.equal(menu.props.children, option);
});

test("single-line menu rows and inputs share a capsule height of twice the group radius", () => {
  const { getSettingsGroupStyles, SettingsGroupDesign: design } = load(
    "src/constants/settingsGroupStyles.ts",
  );
  const styles = getSettingsGroupStyles();
  const borderHeight = styles.card.borderWidth * 2;
  assert.equal(styles.row.minHeight + borderHeight, styles.card.borderRadius * 2);
  assert.equal(styles.singleLineField.minHeight + borderHeight, design.singleLineHeight);
  assert.equal(
    styles.singleLineInput.minHeight + styles.singleLineField.paddingVertical * 2 + borderHeight,
    design.singleLineHeight,
  );
  const { getNativeSettingsGroupStyles } = load("src/constants/nativeSettingsGroupStyles.ios.ts");
  const nativeRowFrame = getNativeSettingsGroupStyles().row.find(
    (modifier) => modifier.name === "frame",
  );
  assert.equal(nativeRowFrame.value.minHeight + borderHeight, design.singleLineHeight);
});
