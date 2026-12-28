const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });

test("the two sheet shortcuts leave the selected day intact, and only Today changes it", (t) => {
  t.mock.timers.enable({
    apis: ["Date", "setTimeout"],
    now: new Date(2026, 11, 31, 23, 59, 59).getTime(),
  });
  const state = hooks();
  const load = modules({
    react: { ...state.react, useLayoutEffect: state.react.useEffect },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      StyleSheet: { hairlineWidth: 1, create: (value) => value },
    },
    "../components/AppBannerAd": { AppBannerAd: "Banner" },
    "../components/AppNotices": { AppNotices: "Notices" },
    "@react-navigation/elements": { useHeaderHeight: () => 96 },
    "../components/AppBottomNavigation": { AppBottomNavigation: "HomeActions" },
    "../components/MonthCalendarPager": { MonthCalendarPager: "Calendar" },
    "src/components/MonthlySummary.tsx": { MonthlySummary: "Summary" },
    "src/components/WeekdayHeader.tsx": { WeekdayHeader: "Weekdays" },
    "src/components/ScreenLoadingOverlay.tsx": { ScreenLoadingOverlay: "Loading" },
    "src/components/homeScreen/HomeAdaptiveLayout.tsx": { HomeAdaptiveLayout: "Layout" },
    "src/components/homeScreen/HomeYearButton.tsx": { HomeYearButton: "YearButton" },
    "src/components/homeScreen/HomeYearCalendar.tsx": { HomeYearCalendar: "YearCalendar" },
    "src/components/homeScreen/HomeTransactionList.tsx": { HomeTransactionList: "Transactions" },
    "src/utils/homeSummary.ts": {
      resolveDisplayedSummary: () => ({
        totalExpense: "120원",
        totalIncome: "300원",
        balanceAmount: 180,
      }),
    },
  });
  const { HomeScreen } = load("src/screens/HomeScreen.tsx");

  const opened = [],
    dates = [],
    heights = [];
  const { primaryHeaderOptions } = load("src/app/primaryHeaderOptions.tsx");
  const header = primaryHeaderOptions("SearchMenu");
  assert.equal(header.headerTransparent, true);
  assert.equal(header.headerStyle.backgroundColor, "transparent");
  const props = {
    entryAppend: { selectedDate: "2024-02-29", disabled: false, onAdd() {} },
    clipboardSuggestion: jsx("Offer", {}),
    state: {
      isLoading: false,
      selectedDate: "2024-02-29",
      visibleMonth: new Date(2024, 1, 1),
      selectedEntries: [],
      handleSelectDate: (date) => dates.push(date),
    },
    setHeaderOptions(options) {
      Object.assign(header, options);
    },
    onSelectCalendarDate: (date) => dates.push(date),
    onOpenSheet: (name) => opened.push(name),
    onFooterHeightChange: (height) => heights.push(height),
  };
  const home = () => state.render(() => HomeScreen(props)).props.children;
  const controls = () => home().find((node) => node?.type === "HomeActions").props;
  const actions = controls();
  assert.equal(actions.entryAppend, props.entryAppend);
  assert.equal(home()[1].props.clipboardSuggestion, props.clipboardSuggestion);
  assert.equal(home()[1].props.renderTransactions().props.entryAppend, undefined);
  actions.onLayout({ nativeEvent: { layout: { height: 78 } } });
  assert.deepEqual(heights, [78]);
  for (const screen of ["charts", "assets"]) {
    actions.onSelect(screen);
    assert.equal(home()[1].props.renderTransactions().props.selectedDate, "2024-02-29");
  }
  assert.deepEqual(opened, ["charts", "assets"]);
  assert.deepEqual(dates, []);
  assert.equal(actions.isTodaySelected, false);
  actions.onSelect("calendar");
  props.state.visibleMonth = new Date(2026, 11, 1);
  props.state.selectedDate = "2026-12-31";
  assert.equal(controls().isTodaySelected, true);
  assert.equal(controls().disabled, false);
  t.mock.timers.tick(1000);
  assert.equal(controls().isTodaySelected, false);
  actions.onSelect("calendar");
  assert.deepEqual(dates, ["2026-12-31", "2027-01-01"]);
  props.state.visibleMonth = new Date(2027, 0, 1);
  props.state.selectedDate = "2027-01-02";
  assert.equal(controls().isTodaySelected, false);
  props.state.selectedDate = "2027-01-01";
  assert.equal(controls().isTodaySelected, true);
  header.headerLeft().props.onPress();
  const annual = home().find((node) => node?.type === "YearCalendar");
  assert.equal(annual.props.headerHeight, 96);
  assert.equal(controls().entryAppend, undefined);
  assert.equal(home()[1].props.hidden, true);
  assert.equal(controls().isTodaySelected, false);
  let jumps = 0;
  annual.props.ref.current = { scrollToToday: () => jumps++ };
  assert.equal(header.headerLeft, undefined);
  assert.equal(header.headerRight(), "SearchMenu");
  for (const screen of ["charts", "assets", "calendar"]) {
    controls().onSelect(screen);
    assert.equal(home()[0].props.initialMonth, annual.props.initialMonth);
  }
  assert.equal(jumps, 1);
  assert.deepEqual(opened.splice(2), ["charts", "assets"]);
  assert.equal(dates.length, 2);
  props.navigationDisabled = true;
  assert.equal(controls().disabled, true);
  controls().onSelect("calendar");
  controls().onSelect("assets");
  assert.equal(dates.length, 2);
  assert.equal(opened.length, 2);
  assert.equal(jumps, 1);
  state.unmount();
});

test("book management refreshes when focused and releases its view when another tab opens", () => {
  const state = hooks();
  let focused = false,
    refreshed = 0;
  const load = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "@react-navigation/native": { useIsFocused: () => focused },
    "src/components/LedgerBookManagementView.tsx": { LedgerBookManagementView: "Books" },
  });
  const { LedgerBooksScreen } = load("src/screens/LedgerBooksScreen.tsx");
  const props = { state: { activeBook: { id: "a" }, refreshExpiredShareCode: () => refreshed++ } };
  const render = () => state.render(() => LedgerBooksScreen(props));
  assert.equal(render(), null);
  assert.equal(refreshed, 0);
  focused = true;
  assert.equal(render().type, "Books");
  render();
  assert.equal(refreshed, 1);
  props.state.activeBook = { id: "b" };
  render();
  assert.equal(refreshed, 2);
  focused = false;
  assert.equal(render(), null);
  state.unmount();
});
