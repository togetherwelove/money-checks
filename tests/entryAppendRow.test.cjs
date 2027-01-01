const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, currencyMock, hooks } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });
let isPullRefreshing = false;
let focused = true;
let cancelledScrolls = 0;
const nodes = (node) =>
  Array.isArray(node)
    ? node.flatMap(nodes)
    : node?.props
      ? [node, ...nodes(node.props.children)]
      : [];

test("home requests entries in registration order both on load and refresh", async () => {
  const state = hooks();
  const date = "2026-11-23";
  const entries = [
    { id: "older", amount: 10 },
    { id: "newer", amount: 20 },
  ];
  const queries = [];
  const loadSelectedEntries = modules({
    react: state.react,
    "src/lib/ledgerEntries.ts": {
      fetchLedgerEntries: async (...args) => {
        queries.push(args);
        return entries;
      },
    },
    "src/lib/logAppError.ts": { logAppError() {} },
    "src/lib/performanceTrace.ts": { createPerformanceTrace: () => () => {} },
  });
  const { useSelectedDateEntries } = loadSelectedEntries(
    "src/hooks/ledgerScreenState/useSelectedDateEntries.ts",
  );
  const { buildLedgerEntryListSignature } = loadSelectedEntries(
    "src/utils/ledgerEntrySignature.ts",
  );
  let firstFrame;
  const render = () =>
    state.render(() => {
      const details = useSelectedDateEntries("book", date, buildLedgerEntryListSignature(entries));
      firstFrame ??= details;
      return details;
    });
  render();
  assert.equal(firstFrame.isLoadingSelectedDateEntries, true);
  await new Promise(setImmediate);
  await render().refreshSelectedDateEntries();
  assert.equal(queries.length, 2);
  for (const [book, start, end, options] of queries) {
    assert.equal(book, "book");
    assert.equal(start, date);
    assert.equal(end, date);
    assert.equal(options.orderBy, "created_at");
    assert.equal(options.ascending, true);
  }
  state.unmount();
});

const load = modules({
  "expo-glass-effect": { isLiquidGlassAvailable: () => false },
  "@react-navigation/native": { useIsFocused: () => focused },
  "react/jsx-runtime": { jsx, jsxs: jsx },
  "react-native": {
    Animated: { View: "AnimatedView" },
    Pressable: "Pressable",
    Text: "Text",
    View: "View",
    ScrollView: "Scroll",
    RefreshControl: "Refresh",
    ActivityIndicator: "Loading",
    StyleSheet: { create: (x) => x },
  },
  "src/components/AppIcons.tsx": { Feather: "Icon", MaterialCommunityIcons: "MaterialIcon" },
  "src/hooks/useClipboardExpansionAnimation.ts": { useClipboardExpansionAnimation: () => 1 },
  "src/hooks/useEntryAppendScroll.ts": {
    useEntryAppendScroll: () => ({
      cancelPendingScroll: () => {
        cancelledScrolls++;
      },
    }),
  },
  "src/hooks/usePullToRefresh.ts": {
    usePullToRefresh: (onRefresh) => ({ isPullRefreshing, onPullRefresh: onRefresh }),
  },
  "src/contexts/ExpenseTextColorContext.tsx": {
    useExpenseTextColor: () => ({ textStyle: { color: "expense-preference" } }),
  },
  "src/lib/currencyPreference.ts": currencyMock,
  "src/components/LedgerEntryList.tsx": { LedgerEntryList: "List" },
  "src/components/ledgerEntryDeleteAlert.ts": { showLedgerEntryDeleteAlert() {} },
});
const { LedgerEntryAddButton } = load("src/components/LedgerEntryAddButton.tsx");
const { LedgerEntryEmptyState } = load("src/components/LedgerEntryEmptyState.tsx");

test("empty entries show only a muted title centered in the available list area", () => {
  const { getAppColors } = load("src/constants/colors.ts");
  const { AppFontSize } = load("src/constants/typography.ts");
  const empty = LedgerEntryEmptyState({});
  assert.equal(empty.props.style.flexGrow, 1);
  assert.equal(empty.props.style.alignItems, "center");
  assert.equal(empty.props.style.justifyContent, "center");
  const title = empty.props.children;
  assert.equal(title.type, "Text");
  assert.equal(title.props.children, "내역 없음");
  assert.equal(title.props.style.fontSize, AppFontSize.title);
  assert.equal(title.props.style.color, getAppColors().mutedStrongText);
});

test("home refresh does not insert a loading spacer into empty or populated lists", () => {
  const { HomeTransactionList } = load("src/components/homeScreen/HomeTransactionList.tsx");
  const renderList = (entries, isLoading, hasError = false) =>
    HomeTransactionList({
      entries,
      isLoading,
      hasError,
      selectedDate: "2026-12-21",
      onRefresh: async () => {},
    });
  const hasEmpty = (tree) => nodes(tree).some((node) => node.type === LedgerEntryEmptyState);
  const loading = renderList([], true);
  assert.equal(nodes(loading).filter((node) => node.type === "Loading").length, 1);
  assert.equal(hasEmpty(loading), false);
  assert.equal(hasEmpty(renderList([], false, true)), false);
  try {
    for (const entries of [[], [{ id: "entry" }]]) {
      isPullRefreshing = false;
      const initial = renderList(entries, false);
      isPullRefreshing = true;
      const pulling = renderList(entries, true);
      assert.equal(pulling.props.refreshControl.props.refreshing, true);
      assert.equal(nodes(pulling).filter((node) => node.type === "Loading").length, 0);
      assert.equal(hasEmpty(pulling), false);
      isPullRefreshing = false;
      const completed = renderList(entries, false);
      for (const tree of [initial, pulling, completed]) {
        const list = nodes(tree).find((node) => node.type === "List");
        assert.equal(list?.props.entries, entries.length ? entries : undefined);
        assert.equal(hasEmpty(tree), entries.length === 0 && tree !== pulling);
      }
    }
  } finally {
    isPullRefreshing = false;
  }
});

test("all entries shows empty copy only after a successful refresh", async () => {
  const h = hooks();
  let pulling = false;
  let isRefreshing = true;
  let errorMessage = null;
  let retries = 0;
  let isLoadMoreError = false;
  let nextPageRequests = 0;
  let dismissals = 0;
  const queries = [];
  const memberRequests = [];
  const entries = [],
    categories = [];
  const loadScreen = modules({
    react: { ...h.react, useDeferredValue: (value) => value },
    "src/lib/ledgerBooks.ts": {
      fetchLedgerBookMembers: async (bookId, signal) => {
        memberRequests.push({ bookId, signal });
        return [
          { userId: "self", displayName: "가족" },
          { userId: "friend", displayName: "친구" },
        ];
      },
    },
    "src/lib/logAppError.ts": { logAppError: () => assert.fail("Unexpected members error") },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      Keyboard: { dismiss: () => dismissals++ },
      FlatList: "List",
      RefreshControl: "Refresh",
      ActivityIndicator: "Loading",
      StyleSheet: { create: (value) => value },
    },
    "react-native-safe-area-context": { SafeAreaView: "SafeArea" },
    "src/hooks/usePullToRefresh.ts": {
      usePullToRefresh: () => ({ isPullRefreshing: pulling, onPullRefresh() {} }),
    },
    "src/hooks/useAllLedgerEntries.ts": {
      useAllLedgerEntries: (query) => {
        queries.push(query);
        return {
          entries,
          isRefreshing,
          errorMessage,
          isLoadMoreError,
          hasMore: true,
          refreshEntries: () => retries++,
          loadMoreEntries: () => nextPageRequests++,
        };
      },
    },
    "src/hooks/useLedgerCategories.ts": { useLedgerCategories: () => categories },
    "src/hooks/useLedgerCategoryIconMap.ts": { useLedgerCategoryIconMap: () => new Map() },
    "../hooks/useNativeAdCache": { useNativeAdCache: () => null },
    "../components/AppNativeAdCard": { AppNativeAdCard: "Ad" },
    "src/components/AppIcons.tsx": { Feather: "Feather" },
    "src/components/AppFooterContentInset.tsx": { AppFooterContentInset: "Inset" },
    "src/components/LedgerEntryListItem.tsx": { LedgerEntryListItem: "Item" },
    "src/components/allEntries/AllEntriesFilterBar.tsx": {
      AllEntriesFilterBar: "Filter",
      AllEntriesActiveFilters: "Chips",
    },
    "src/components/allEntries/AllEntriesFilterSheet.tsx": { AllEntriesFilterSheet: "FilterSheet" },
  });
  const { AllEntriesScreen } = loadScreen("src/screens/AllEntriesScreen.tsx");
  const renderList = () =>
    nodes(
      h.render(() =>
        AllEntriesScreen({
          activeBook: { id: "book" },
          showsNativeAds: false,
        }),
      ),
    ).find((node) => node.type === "List");
  const onCloseSearch = () => {};
  const search = () =>
    nodes(
      h.render(() =>
        AllEntriesScreen({
          activeBook: { id: "book" },
          onCloseSearch,
          showsNativeAds: false,
        }),
      ),
    );
  const initial = search();
  const filter = initial.find((node) => node.type === "Filter").props;
  const results = initial.find((node) => node.type === "List").props;
  assert.equal(filter.onCloseSearch, onCloseSearch);
  assert.deepEqual(Array.from(initial[0].props.edges), ["top"]);
  const header = initial[0].props.children[0].props;
  assert.equal(header.pointerEvents, "box-none");
  const headerStyle = Object.assign({}, ...header.style);
  assert.ok(headerStyle.zIndex > 0);
  assert.equal(headerStyle.backgroundColor, undefined);
  const checkOverlap = (height) => {
    header.onLayout({ nativeEvent: { layout: { height } } });
    const list = search().find((node) => node.type === "List").props;
    const frame = Object.assign({}, ...list.style);
    const content = Object.assign({}, ...list.contentContainerStyle);
    assert.equal(frame.marginTop, -height);
    assert.equal(content.paddingTop, height);
    assert.equal(list.scrollIndicatorInsets.top, height);
    assert.equal(list.refreshControl.props.progressViewOffset, height);
  };
  checkOverlap(54);
  assert.equal(queries.at(-1).searchQuery, "");
  assert.equal(results.keyboardShouldPersistTaps, "handled");
  assert.equal(results.automaticallyAdjustKeyboardInsets, true);
  const scrolls = [];
  results.ref.current = { scrollToOffset: ({ offset }) => scrolls.push(offset) };
  filter.onChangeSearchQuery("  커피  ");
  const filtered = search();
  assert.equal(queries.at(-1).searchQuery, "커피");
  checkOverlap(58);
  const isTotal = (node) => node.type?.name === "AllEntriesTotals";
  const hasScrollingTotals = (tree) =>
    nodes(tree.find((node) => node.type === "List").props.ListHeaderComponent).some(isTotal);
  assert.ok(!filtered.some(isTotal) && hasScrollingTotals(filtered));
  // The same totals stay fixed outside search unless height is limited.
  const regular = () =>
    nodes(h.render(() => AllEntriesScreen({ activeBook: { id: "book" }, showsNativeAds: false })));
  assert.ok(regular().some(isTotal));
  filtered[0].props.onLayout({ nativeEvent: { layout: { height: 310 } } });
  assert.ok(hasScrollingTotals(search()));
  assert.ok(hasScrollingTotals(regular()));
  regular()[0].props.onLayout({ nativeEvent: { layout: { height: 780 } } });
  assert.ok(regular().some(isTotal));
  assert.ok(hasScrollingTotals(search()));
  filter.onChangeSearchQuery("");
  search();
  assert.equal(queries.at(-1).searchQuery, "");
  assert.deepEqual(scrolls, [0, 0]);
  const ordinary = renderList().props;
  assert.equal(ordinary.style.marginTop, undefined);
  assert.equal(ordinary.contentContainerStyle.paddingTop, undefined);
  assert.equal(ordinary.scrollIndicatorInsets, undefined);
  const initialEmpty = ordinary.ListEmptyComponent;
  assert.equal(nodes(initialEmpty).filter((node) => node.type === "Loading").length, 1);
  pulling = true;
  const list = renderList();
  assert.equal(list.props.refreshControl.props.refreshing, true);
  assert.equal(
    nodes(list.props.ListEmptyComponent).filter((node) => node.type === "Loading").length,
    0,
  );
  assert.equal(list.props.ListEmptyComponent.type, initialEmpty.type);
  assert.strictEqual(list.props.ListEmptyComponent.props.style, initialEmpty.props.style);
  const emptyText = (list) =>
    nodes(list.props.ListEmptyComponent).filter((node) => node.type === "Text");
  assert.equal(emptyText(list).length, 0);
  pulling = false;
  isRefreshing = false;
  errorMessage = "조회 실패";
  const failed = renderList();
  assert.equal(emptyText(failed).length, 0);
  const retry = nodes(failed.props.ListHeaderComponent).find(
    (node) => node.type === "Pressable" && nodes(node).some((n) => n.props.children === "재시도"),
  );
  retry.props.onPress();
  assert.equal(retries, 1);
  errorMessage = null;
  const emptyList = renderList();
  assert.equal(emptyList.props.contentContainerStyle.flexGrow, 1);
  assert.equal(
    emptyList.props.ListEmptyComponent.type,
    loadScreen("src/components/LedgerEntryEmptyState.tsx").LedgerEntryEmptyState,
  );
  filter.onChangeSearchQuery("커피");
  assert.equal(emptyText(renderList())[0].props.children, "조건에 맞는 기록이 없어요.");
  filter.onChangeSearchQuery("");
  entries.push({ id: "first" });
  isLoadMoreError = true;
  errorMessage = "추가 조회 실패";
  const partial = renderList().props;
  const findRetry = (tree) => nodes(tree).find((node) => node.type === "Pressable");
  assert.equal(findRetry(partial.ListHeaderComponent), undefined);
  partial.onEndReached();
  assert.equal(nextPageRequests, 0);
  findRetry(partial.ListFooterComponent).props.onPress();
  assert.equal(nextPageRequests, 1);
  assert.equal(retries, 1);
  errorMessage = null;
  isLoadMoreError = false;
  assert.equal(findRetry(renderList().props.ListFooterComponent), undefined);
  renderList().props.onEndReached();
  assert.equal(nextPageRequests, 2);
  const dateRange = { startDate: "2026-11-01", endDate: "2026-11-30" };
  const reportCategoryFilter = {
    bookId: "book",
    requestId: 1,
    categories: [{ id: "food", label: "식비" }],
    entryType: "expense",
    dateRange,
  };
  h.render(() =>
    AllEntriesScreen({
      activeBook: { id: "book" },
      showsNativeAds: false,
      reportCategoryFilter,
    }),
  );
  assert.deepEqual(Array.from(queries.at(-1).selectedCategoryIds), ["food"]);
  assert.equal(queries.at(-1).dateRange, dateRange);
  assert.equal(queries.at(-1).entryTypeFilter, "expense");
  const incomeFilter = {
    ...reportCategoryFilter,
    requestId: 2,
    entryType: "income",
    categories: [{ id: "salary", label: "월급" }],
  };
  h.render(() =>
    AllEntriesScreen({
      activeBook: { id: "book" },
      showsNativeAds: false,
      reportCategoryFilter: incomeFilter,
    }),
  );
  assert.deepEqual(Array.from(queries.at(-1).selectedCategoryIds), ["salary"]);
  assert.equal(queries.at(-1).dateRange, dateRange);
  assert.equal(queries.at(-1).entryTypeFilter, "income");
  const memberFilter = {
    ...incomeFilter,
    categories: [],
    members: [
      { key: "id:first", label: "가족" },
      { key: "id:second", label: "가족" },
    ],
    requestId: 3,
  };
  const memberScreen = (bookId = "book", closeSearch) =>
    nodes(
      h.render(() =>
        AllEntriesScreen({
          activeBook: { id: bookId },
          currentUserId: "self",
          showsNativeAds: false,
          reportCategoryFilter: memberFilter,
          onCloseSearch: closeSearch,
        }),
      ),
    );
  const inline = memberScreen("book", onCloseSearch);
  assert.equal(inline.find((node) => node.type === "Filter").props.filterCount, 4);
  assert.ok(!inline.some((node) => node.type === "Chips"));
  const scrollingHeader = inline.find((node) => node.type === "List").props.ListHeaderComponent;
  const chips = nodes(scrollingHeader).find((node) => node.type === "Chips");
  assert.deepEqual(Array.from(chips.props.memberKeys), ["id:first", "id:second"]);
  assert.ok(hasScrollingTotals(inline));
  const bar = memberScreen().find((node) => node.type === "Chips");
  assert.deepEqual(Array.from(queries.at(-1).memberKeys), ["id:first", "id:second"]);
  assert.equal(queries.at(-1).selectedCategoryIds.length, 0);
  bar.props.onRemoveMember("id:first");
  const updated = memberScreen();
  assert.deepEqual(Array.from(queries.at(-1).memberKeys), ["id:second"]);
  assert.equal(queries.at(-1).dateRange, dateRange);
  updated.find((node) => node.props.onReset).props.onReset();
  memberScreen();
  assert.equal(queries.at(-1).memberKeys.length, 0);
  memberScreen("other");
  assert.equal(queries.at(-1).memberKeys.length, 0);
  assert.equal(queries.at(-1).dateRange, null);
  memberScreen();
  assert.equal(queries.at(-1).memberKeys.length, 2);
  memberScreen("other");
  assert.equal(queries.at(-1).memberKeys.length, 0);
  assert.equal(memberRequests.length, 0);
  const fromOtherBook = () => memberScreen("other");
  fromOtherBook()
    .find((node) => node.type === "Filter")
    .props.onOpenFilter();
  assert.equal(dismissals, 1);
  const sheet = () => fromOtherBook().find((node) => node.type === "FilterSheet").props;
  assert.equal(sheet().memberOptions.status, "loading");
  await new Promise(setImmediate);
  assert.equal(memberRequests.length, 1);
  assert.equal(memberRequests[0].bookId, "other");
  const options = sheet().memberOptions;
  assert.deepEqual(
    Array.from(options.members, (item) => item.label),
    ["가족 (본인)", "친구"],
  );
  const chosen = options.members.map((member) => member.key);
  const filterSheet = sheet();
  filterSheet.onApply("expense", ["food"], dateRange, chosen);
  filterSheet.onClose();
  const appliedBar = fromOtherBook().find((node) => node.type === "Chips").props;
  assert.equal(memberRequests[0].signal.aborted, true);
  assert.equal(appliedBar.members[0].label, "가족 (본인)");
  assert.equal(appliedBar.quickMembers, undefined);
  assert.deepEqual(Array.from(queries.at(-1).memberKeys), ["id:self", "id:friend"]);
  assert.equal(queries.at(-1).dateRange, dateRange);
  assert.deepEqual(Array.from(queries.at(-1).selectedCategoryIds), ["food"]);
  appliedBar.onRemoveMember("id:friend");
  const quickBar = () => fromOtherBook().find((node) => node.type === "Chips").props;
  assert.equal(quickBar().quickMembers[0].label, "내 내역만");
  fromOtherBook()
    .find((node) => node.type === "Filter")
    .props.onChangeSearchQuery("점심");
  quickBar().onSelectMember("id:friend");
  quickBar();
  assert.deepEqual(Array.from(queries.at(-1).memberKeys), ["id:friend"]);
  quickBar().onSelectMember("id:self");
  quickBar();
  assert.equal(queries.at(-1).searchQuery, "점심");
  assert.equal(queries.at(-1).dateRange, dateRange);
  assert.equal(queries.at(-1).entryTypeFilter, "expense");
  assert.deepEqual(Array.from(queries.at(-1).selectedCategoryIds), ["food"]);
  assert.deepEqual(Array.from(queries.at(-1).memberKeys), ["id:self"]);
  quickBar().onSelectMember(null);
  quickBar();
  assert.equal(queries.at(-1).memberKeys.length, 0);
  assert.equal(memberRequests.length, 1);
  h.unmount();
});
function render(extra = {}) {
  const calls = [];
  const action = LedgerEntryAddButton({
    selectedDate: "2026-10-27",
    disabled: false,
    compact: false,
    onAdd: () => calls.push("add"),
    ...extra,
  });
  return { action: action.type(action.props), calls };
}

function buttonStyle(button, pressed = false) {
  return Object.assign({}, ...button.props.style({ pressed }).flat());
}

test("the background tab cannot take over the tutorial's add button reference", () => {
  const { tutorialTargets } = load("src/lib/tutorialTargets.ts");
  assert.equal(render().action.props.ref, tutorialTargets.append.ref);
  focused = false;
  try {
    assert.equal(render().action.props.ref, undefined);
  } finally {
    focused = true;
  }
});

test("the add capsule keeps its date, brand contrast, single-line label and guest guidance", () => {
  const colors = load("src/constants/colors.ts").getAppColors();
  const { action, calls } = render();
  assert.equal(action.type, "Pressable");
  assert.match(action.props.accessibilityLabel, /내역 추가.*2026년 10월 27일/);
  const [icon, title] = action.props.children;
  assert.equal(icon.props.name, "plus");
  assert.equal(icon.props.color, colors.onPrimary);
  assert.equal(title.props.children, "내역 추가");
  assert.equal(title.props.numberOfLines, 1);
  assert.equal(title.props.adjustsFontSizeToFit, true);
  assert.equal(title.props.style[0].color, colors.onPrimary);
  const normal = buttonStyle(action);
  assert.equal(normal.height, 44);
  assert.equal(normal.borderRadius, normal.height / 2);
  assert.equal(normal.backgroundColor, colors.primary);
  assert.ok(buttonStyle(action, true).opacity < 1);
  const small = buttonStyle(render({ compact: true }).action);
  assert.equal(small.height, normal.height);
  assert.ok(small.paddingEnd < normal.paddingEnd);
  assert.match(
    render({ hintLabel: "로그인 후 등록" }).action.props.accessibilityHint,
    /로그인 후 등록/,
  );
  assert.deepEqual(calls, []);
  action.props.onPress();
  assert.deepEqual(calls, ["add"]);
});

test("the clipboard card and the fixed add button keep review, dismissal and dates independent", () => {
  const { LedgerClipboardSuggestion } = load("src/components/LedgerClipboardSuggestion.tsx");
  const { tutorialTargets } = load("src/lib/tutorialTargets.ts");
  const { action, calls } = render();
  const offer = LedgerClipboardSuggestion({
    selectedDate: "2026-10-27",
    draft: { amount: "8500", content: "Coffee", date: "2026-10-26", type: "expense" },
    onReview: () => calls.push("review"),
    onDismiss: () => calls.push("dismiss"),
  });
  const [review, dismiss] = offer.props.children;
  assert.equal(action.props.ref, tutorialTargets.append.ref);
  assert.equal(review.props.ref, undefined);
  assert.match(action.props.accessibilityLabel, /내역 추가.*27일/);
  assert.ok(nodes(offer).some((n) => n.props.children === "10월 26일 · 복사한 결제"));
  assert.match(review.props.accessibilityLabel, /Coffee.*8,500.*26일.*확인 후 추가/);
  assert.match(dismiss.props.accessibilityLabel, /닫기/);
  assert.equal(buttonStyle(dismiss).width, 44);
  assert.equal(buttonStyle(dismiss).height, 44);
  for (const button of [review, dismiss]) {
    assert.ok(buttonStyle(button, true).backgroundColor);
    assert.notEqual(
      buttonStyle(button, true).backgroundColor,
      offer.props.style[0].backgroundColor,
    );
  }
  assert.ok(
    nodes(offer).some((n) =>
      n.props.style?.some?.((style) => style?.color === "expense-preference"),
    ),
  );
  assert.deepEqual(calls, []);
  action.props.onPress();
  review.props.onPress();
  dismiss.props.onPress();
  assert.deepEqual(calls, ["add", "review", "dismiss"]);
});

test("copied cancellations use the selected date if missing and keep a different year visible", () => {
  const { LedgerClipboardSuggestion } = load("src/components/LedgerClipboardSuggestion.tsx");
  const colors = load("src/constants/colors.ts").getAppColors();
  for (const [date, expected] of [
    [null, /10월 27일 · 복사한 결제 취소/],
    ["2025-11-30", /2025년 11월 30일.*복사한 결제 취소/],
  ]) {
    const offer = LedgerClipboardSuggestion({
      selectedDate: "2026-10-27",
      draft: { amount: "8500", content: "Coffee", date, type: "income" },
      onReview: assert.fail,
      onDismiss: assert.fail,
    });
    assert.ok(nodes(offer).some((n) => n.type === "Text" && expected.test(n.props.children)));
    assert.ok(nodes(offer).some((n) => n.props.style?.[1]?.color === colors.clipboardIncome));
  }
});

test("loading and unavailable ledgers explain the disabled add button in the list", () => {
  const { EntryComposerCopy: copy } = load("src/constants/entryComposer.ts");
  const { HomeTransactionList } = load("src/components/homeScreen/HomeTransactionList.tsx");
  for (const hintLabel of [copy.loading, copy.selectBookHint, copy.unavailable]) {
    const ui = render({ disabled: true, hintLabel });
    assert.equal(ui.action.props.disabled, true);
    assert.equal(ui.action.props.accessibilityHint, hintLabel);
    ui.action.props.onPress();
    assert.deepEqual(ui.calls, []);
    const list = nodes(
      HomeTransactionList({
        entries: [],
        isLoading: hintLabel === copy.loading,
        selectedDate: "2026-10-27",
        entryHint: hintLabel,
        onRefresh: assert.fail,
      }),
    );
    assert.ok(list.some((n) => n.type === "Text" && n.props.children === hintLabel));
    assert.equal(
      list.some((n) => n.type === "List" || n.type === LedgerEntryEmptyState),
      false,
    );
  }
});

test("home keeps pull-to-refresh without the date, count or a duplicate add action", async () => {
  const { HomeTransactionList } = load("src/components/homeScreen/HomeTransactionList.tsx");
  const { HOME_FOOTER_CLEARANCE } = load("src/constants/menu.ts");
  let refreshCalls = 0;
  const onRefresh = async () => {
    refreshCalls++;
  };
  for (const entries of [[], [{ id: "entry" }]]) {
    const callsBeforeRender = refreshCalls;
    const tree = HomeTransactionList({
      entries,
      selectedDate: "2026-12-21",
      isLoading: false,
      topInset: entries.length ? 48 : 0,
      bottomInset: HOME_FOOTER_CLEARANCE,
      onRefresh,
    });
    assert.equal(refreshCalls, callsBeforeRender);
    assert.equal(tree.props.refreshControl.type, "Refresh");
    assert.equal(tree.props.refreshControl.props.refreshing, false);
    assert.equal(tree.props.bounces, true);
    assert.equal(tree.props.alwaysBounceVertical, true);
    const content = nodes(tree);
    assert.equal(tree.props.contentContainerStyle.flexGrow, 1);
    assert.equal(tree.props.contentContainerStyle.paddingBottom, HOME_FOOTER_CLEARANCE);
    assert.equal(tree.props.contentContainerStyle.paddingTop, entries.length ? 48 : 0);
    assert.equal(
      tree.props.refreshControl.props.progressViewOffset,
      tree.props.contentContainerStyle.paddingTop,
    );
    assert.equal(tree.props.automaticallyAdjustContentInsets, false);
    assert.equal(tree.props.contentInsetAdjustmentBehavior, "never");
    assert.equal(
      content.some((n) => n.props.accessibilityRole === "header"),
      false,
    );
    assert.equal(
      content.some((n) => n.type === "Text" || n.type === "Pressable"),
      false,
    );
    assert.equal(
      content.some((n) => n.type === LedgerEntryEmptyState),
      entries.length === 0,
    );
    assert.equal(tree.props.style.maxWidth, 720);
    assert.equal(tree.props.style.width, "100%");
    assert.equal(tree.props.style.alignSelf, "center");
    const cancellationsBeforePull = cancelledScrolls;
    await tree.props.refreshControl.props.onRefresh();
    assert.equal(cancelledScrolls, cancellationsBeforePull + 1);
    assert.equal(refreshCalls, callsBeforeRender + 1);
  }
});
