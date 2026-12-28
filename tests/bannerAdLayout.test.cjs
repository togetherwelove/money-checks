const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });

function bannerHarness() {
  const state = hooks();
  const load = modules({
    react: state.react,
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Platform: { OS: "ios" },
      StyleSheet: { create: (value) => value },
    },
    "react-native-google-mobile-ads": {
      BannerAd: "Banner",
      BannerAdSize: { BANNER: "BANNER" },
      TestIds: { BANNER: "test-banner" },
    },
    "src/lib/ads/adUnitId.ts": { resolveAdMobAdUnitId: () => "test-banner" },
    "src/lib/ads/adMobLoadError.ts": { logAdMobLoadError() {} },
    "src/lib/ads/adRequestOptions.ts": { getAdRequestOptions: () => ({}) },
  });
  const { AppBannerAd, BannerAdSlot } = load("src/components/AppBannerAd.native.tsx");
  const { BannerAdLayout } = load("src/constants/ads.ts");
  return { AppBannerAd, BannerAdSlot, BannerAdLayout, state };
}

test("a resized banner slot releases its reserved height when the ad cannot fit", () => {
  const { state, BannerAdSlot, BannerAdLayout } = bannerHarness();
  const style = { height: BannerAdLayout.height };
  const slot = () => state.render(() => BannerAdSlot({ style, children: "ad" }));
  const resize = (width) => slot().props.onLayout({ nativeEvent: { layout: { width } } });
  assert.equal(slot().props.children, null);
  resize(BannerAdLayout.width);
  assert.equal(slot().props.children, "ad");
  resize(BannerAdLayout.width - 1);
  assert.equal(slot().props.children, null);
  assert.equal(slot().props.style, undefined);
  resize(BannerAdLayout.width + 10);
  assert.equal(slot().props.children, "ad");
  assert.equal(slot().props.style, style);
  state.unmount();
});

test("banner keeps its frame through delayed load, failure and retry", () => {
  const { state, AppBannerAd, BannerAdLayout } = bannerHarness();
  const renderFrame = () => state.render(() => AppBannerAd({})).props.children.props.children;
  const initial = renderFrame();
  assert.equal(initial.props.style[0].width, BannerAdLayout.width);
  assert.equal(initial.props.style[0].height, BannerAdLayout.height);
  assert.equal(initial.props.style[0].overflow, "hidden");
  assert.equal(initial.props.style[1].opacity, 0);
  initial.props.children.props.onAdLoaded();
  const loaded = renderFrame();
  assert.equal(loaded.props.style[1], false);
  assert.equal(loaded.props.style[0], initial.props.style[0]);
  loaded.props.children.props.onAdFailedToLoad(new Error("no fill"));
  const failed = renderFrame();
  assert.equal(failed.props.style[1].opacity, 0);
  assert.equal(failed.props.style[0], initial.props.style[0]);
  failed.props.children.props.onAdLoaded();
  assert.equal(renderFrame().props.style[1], false);
  state.unmount();
});

test("home keeps the summary below the calendar and reserves the banner without remounting it on date changes", () => {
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
    "../components/AppBannerAd": { AppBannerAd: "Banner", BannerAdSlot: "Slot" },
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
  const { parseIsoDate } = load("src/utils/calendar.ts");
  const dates = [];
  let header;
  const props = {
    reservesBannerAdSpace: true,
    showsBannerAd: false,
    calendarHeatmapMode: "off",
    onSelectCalendarDate() {},
    setHeaderOptions(options) {
      header = options;
    },
    calendarSummaryMode: "monthly",
    onSelectSummaryMode() {},
    state: {
      visibleMonth: new Date(2026, 10, 1),
      selectedDate: "2026-11-25",
      selectedEntries: [],
      handleSelectDate: (date) => dates.push(date),
    },
  };
  const renderSlot = () => {
    const root = state.render(() => HomeScreen(props));
    assert.equal(root.type, "View");
    const { AppLayout } = load("src/constants/layout.ts");
    assert.equal(
      Object.assign({}, ...root.props.style).paddingTop,
      96 + AppLayout.screenTopPadding,
    );
    const [, layout] = root.props.children;
    const [month, , calendar, summary, notices] = layout.props.calendar.props.children;
    assert.equal(notices.type, "Notices");
    const yearButton = header.headerLeft();
    const [item] = header.unstable_headerLeftItems();
    assert.equal(item.element, yearButton);
    assert.equal(item.hidesSharedBackground, true);
    assert.equal(header.headerRight, undefined);
    assert.equal(header.unstable_headerRightItems, undefined);
    assert.equal(yearButton.type, "YearButton");
    assert.equal(yearButton.props.year, `${props.state.visibleMonth.getFullYear()}년`);
    assert.equal(month.type, "Text");
    assert.equal(month.props.accessibilityRole, "header");
    assert.equal(month.props.children, `${props.state.visibleMonth.getMonth() + 1}월`);
    const [weekdays, pager] = calendar.props.children;
    assert.equal(weekdays.type, "Weekdays");
    assert.equal(pager.type, "Calendar");
    assert.equal(pager.props.heatmapMode, props.calendarHeatmapMode);
    assert.equal(summary.props.children.type, "Summary");
    assert.equal(summary.props.children.props.totalExpense, "120원");
    assert.equal(summary.props.children.props.totalIncome, "300원");
    assert.equal(summary.props.children.props.balanceAmount, 180);
    assert.equal(summary.props.children.props.calendarSummaryMode, props.calendarSummaryMode);
    assert.equal(summary.props.children.props.onSelectSummaryMode, props.onSelectSummaryMode);
    const bannerSlot = layout.props.transactionHeader;
    assert.equal(bannerSlot.props.children?.type ?? null, props.showsBannerAd ? "Banner" : null);
    assert.ok(!Array.isArray(bannerSlot.props.children));
    assert.equal(pager.props.onSelectDate, props.onSelectCalendarDate);
    const list = layout.props.renderTransactions();
    assert.equal(list.type, "Transactions");
    assert.equal(list.props.selectedDate, props.state.selectedDate);
    assert.equal(list.props.selectedDate, pager.props.selectedDate);
    assert.equal(list.props.entries, props.state.selectedEntries);
    return bannerSlot;
  };
  const pending = renderSlot();
  assert.equal(pending.props.children, null);
  assert.ok(pending.props.style[1].height > 0);
  props.showsBannerAd = true;
  const ready = renderSlot();
  assert.equal(ready.props.children.type, "Banner");
  assert.equal(ready.props.style[1].height, pending.props.style[1].height);
  const home = () => state.render(() => HomeScreen(props)).props.children;
  const [initialYear, layout] = home();
  assert.equal(initialYear, null);
  const [, , calendar] = layout.props.calendar.props.children;
  header.headerLeft().props.onPress();
  const year = home()[0];
  assert.equal(year.type, "YearCalendar");
  assert.equal(year.props.initialMonth, props.state.visibleMonth);
  assert.equal(year.props.monthRef, calendar.props.ref);
  assert.equal("selectedDate" in year.props, false);
  assert.equal(year.props.heatmap, null);
  props.calendarHeatmapMode = "highlight";
  assert.equal(home()[0].props.heatmap, null);
  props.state.activeBook = { id: "shared-book" };
  props.state.previousMonthPage = { key: "2026-10", summary: { days: [] } };
  props.state.currentMonthPage = {
    key: "2026-11",
    summary: { days: [{ dayNumber: "25", expense: 120, isCurrentMonth: true }] },
  };
  props.state.nextMonthPage = { key: "2026-12", summary: { days: [] } };
  const { heatmap } = home()[0].props;
  assert.equal(heatmap.bookId, "shared-book");
  assert.ok(heatmap.preview.get("2026-11").has(25));
  assert.equal(home()[0].props.heatmap, heatmap);
  props.calendarHeatmapMode = "background";
  assert.equal(home()[0].props.heatmapMode, "background");
  assert.equal(home()[0].props.heatmap, heatmap);
  props.calendarHeatmapMode = "off";
  assert.equal(home()[0].props.heatmap, null);
  assert.equal(home()[1].props.transactionHeader.props.children, ready.props.children);
  assert.equal(home()[1].props.hidden, true);
  assert.equal(header.headerLeft, undefined);
  assert.equal(header.unstable_headerLeftItems, undefined);
  assert.equal(header.scrollEdgeEffects, undefined);
  year.props.onListLayout();
  assert.equal(header.scrollEdgeEffects.top, "hidden");
  assert.equal(header.scrollEdgeEffects.bottom, "hidden");
  year.props.onSelectMonth(props.state.visibleMonth);
  assert.deepEqual(dates, []);
  const today = parseIsoDate(year.props.todayIsoDate);
  const otherYear = today.getFullYear() + 1;
  year.props.onSelectMonth(new Date(otherYear, 1, 1));
  assert.equal(dates.pop(), `${otherYear}-02-01`);
  props.state.visibleMonth = new Date(otherYear, 0, 1);
  home()[0].props.onSelectMonth(today);
  assert.equal(dates.pop(), year.props.todayIsoDate);
  const [, , currentCalendar] = home()[1].props.calendar.props.children;
  currentCalendar.props.children[1].props.onMoveMonth(1);
  assert.equal(dates.pop(), `${otherYear}-02-01`);
  year.props.onClose();
  assert.equal(home()[0], null);
  assert.equal(home()[1].props.hidden, false);
  assert.equal(header.headerLeft().type, "YearButton");
  assert.equal(header.scrollEdgeEffects, undefined);
  for (const month of [new Date(2026, 11, 1), new Date(2027, 0, 1)]) {
    props.state.visibleMonth = month;
    assert.equal(renderSlot().props.children, ready.props.children);
    header.unstable_headerLeftItems()[0].element.props.onPress();
    assert.equal(home()[0].props.initialMonth, month);
    home()[0].props.onClose();
  }
  props.state.visibleMonth = new Date(2026, 10, 1);
  props.state.selectedDate = "2026-11-26";
  props.state.selectedEntries = [{}, {}];
  assert.equal(renderSlot().props.children, ready.props.children);
  props.state.errorMessage = "failure";
  assert.equal(renderSlot().props.children, ready.props.children);
  props.state.errorMessage = null;
  props.reservesBannerAdSpace = false;
  props.showsBannerAd = false;
  const paid = renderSlot();
  assert.equal(paid.props.children, null);
  assert.equal(paid.props.style[1], false);
  state.unmount();
});
