const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const jsx = (type, props) => ({ type, props });

function navigator(onDismissKeyboard = () => {}, props = {}, os = "ios") {
  const screens = [
    "Account",
    "AllEntries",
    "AllMenu",
    "Assets",
    "AppSettings",
    "CalendarHeatmap",
    "Chart",
    "ChatGptConnection",
    "Help",
    "HelpFaq",
    "Home",
    "NotificationSettings",
    "PaymentNotifications",
    "ShareLedger",
    "Subscription",
    "SupportContact",
    "Support",
  ];
  const overrides = Object.fromEntries(
    screens.map((name) => [
      `src/screens/${name}Screen.tsx`,
      { [`${name}Screen`]: `${name}Screen` },
    ]),
  );
  const load = modules({
    ...overrides,
    react: { Activity: "Activity" },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Platform: { OS: os },
      View: "View",
      Keyboard: { dismiss: onDismissKeyboard },
    },
    "src/components/chartScreen/ChartMonthTitle.tsx": { ChartMonthTitle: "MonthTitle" },
    "src/components/AdaptivePage.tsx": { layoutAppScreen: () => null },
    "src/components/tutorial/ScreenTutorial.tsx": { ScreenTutorial: "Tutorial" },
    "src/components/IconActionButton.tsx": { IconActionButton: "Action" },
    "@react-navigation/native-stack": {
      createNativeStackNavigator: () => ({ Navigator: "Navigator", Screen: "Screen" }),
    },
  });
  return load("src/app/SignedInStackNavigator.tsx").SignedInStackNavigator({
    renderScreenTitle: (screen) => `header:${screen}`,
    headerActions: jsx("HeaderActions", {}),
    ledgerState: {},
    payments: { visible: true },
    ...props,
  });
}

test("home shares the native header without duplicating the calendar title", () => {
  const tree = navigator();
  for (const screen of tree.props.children) {
    const name = screen.props.name;
    const route = { name };
    const options = {
      ...tree.props.screenOptions({ route }),
      ...(name === "charts" || name === "assets"
        ? screen.props.options({ route, navigation: { goBack() {} } })
        : {}),
    };
    assert.notEqual(name, "entry-sheet");
    assert.equal(options.headerShown, true);
    assert.equal(options.headerTitleAlign, "center");
    assert.equal(options.headerBackVisible, !["calendar", "charts", "assets"].includes(name));
    assert.equal(options.gestureEnabled, name !== "calendar");
    assert.equal(options.freezeOnBlur, false);
    assert.equal(options.fullScreenGestureEnabled, false);
    if (name === "calendar") assert.equal(options.headerTitle, "");
    else if (name === "charts") assert.equal(options.headerTitle().type, "MonthTitle");
    else assert.equal(options.headerTitle(), `header:${name}`);
    assert.equal(Boolean(options.headerRight), ["calendar", "charts", "assets"].includes(name));
  }
});

test("home keeps search and menu while both native sheets close to the same calendar", () => {
  for (const os of ["ios", "android"]) {
    const headerActions = jsx("HeaderActions", {});
    const selectedDates = [],
      opened = [],
      months = [];
    const visibleMonth = new Date(2024, 1, 1);
    const tree = navigator(
      undefined,
      {
        headerActions,
        ledgerState: { visibleMonth, setVisibleChartMonth: (month) => months.push(month) },
        onSelectCalendarDate: (date) => selectedDates.push(date),
      },
      os,
    );
    assert.equal(tree.props.initialRouteName, "calendar");
    const root = tree.props.screenOptions({ route: { name: "calendar" } });
    assert.equal(root.headerRight(), headerActions);
    assert.equal(root.unstable_headerRightItems()[0].element, headerActions);
    const screen = (name) => tree.props.children.find((s) => s.props.name === name).props;
    let closes = 0;
    const navigation = {
      isFocused: () => true,
      setOptions() {},
      navigate: (name) => opened.push(name),
      goBack: () => closes++,
    };
    const home = screen("calendar").children({ navigation });
    assert.equal(home.props.setHeaderOptions, navigation.setOptions);
    for (const [name, initial] of [
      ["charts", 0.95],
      ["assets", 0.75],
    ]) {
      home.props.onOpenSheet(name);
      const options = screen(name).options({ route: { name }, navigation });
      assert.equal(options.presentation, "formSheet");
      assert.equal(options.animation, "slide_from_bottom");
      assert.equal(options.headerBackVisible, false);
      assert.equal(options.sheetGrabberVisible, true);
      assert.equal(options.gestureEnabled, true);
      assert.deepEqual(Array.from(options.sheetAllowedDetents), [initial, 1]);
      assert.equal(options.sheetInitialDetentIndex, 0);
      const close =
        os === "ios" ? options.unstable_headerRightItems()[0] : options.headerRight().props;
      close.onPress();
    }
    assert.equal(closes, 2);
    assert.deepEqual(opened, ["charts", "assets"]);
    assert.deepEqual(months, [visibleMonth]);
    assert.deepEqual(selectedDates, []);
    navigation.isFocused = () => false;
    home.props.onOpenSheet("assets");
    assert.equal(opened.length, 2);
  }
});

test("both free and Plus accounts can open the expense highlight sheet on either platform", () => {
  const load = modules();
  const route = "calendar-heatmap";
  assert.ok(load("src/app/signedInNavigation.ts").isSignedInStackScreen(route));
  assert.equal(load("src/lib/appScreenLabels.ts").getAppScreenLabel(route), "달력 지출 표시");
  for (const os of ["ios", "android"]) {
    const calls = [];
    const navigation = {
      navigate: (name) => calls.push(name),
      goBack: () => calls.push("back"),
      isFocused: () => true,
    };
    const props = {
      calendarHeatmapMode: "highlight",
      isPlusActive: true,
      onChangeCalendarHeatmap: (mode) => calls.push(mode),
    };
    const screen = (name, overrides) =>
      navigator(undefined, { ...props, ...overrides }, os).props.children.find(
        (s) => s.props.name === name,
      ).props;
    const open = (overrides) =>
      screen("app-settings", overrides).children({ navigation }).props.onOpenCalendarHeatmap();
    open({ disabled: true });
    navigation.isFocused = () => false;
    open();
    assert.deepEqual(calls, []);
    navigation.isFocused = () => true;
    open({ isPlusActive: false });
    open();
    const sheet = screen(route, { isPlusActive: false });
    const options = sheet.options({ navigation });
    assert.equal(options.presentation, "formSheet");
    assert.equal(options.sheetGrabberVisible, true);
    assert.equal(options.sheetAllowedDetents, "fitToContents");
    const content = sheet.children({ navigation });
    assert.equal(content.props.mode, "highlight");
    assert.equal(content.props.isPlusActive, false);
    assert.equal(screen(route).children({ navigation }).props.isPlusActive, true);
    assert.equal(content.props.onChange, props.onChangeCalendarHeatmap);
    const close = os === "ios" ? options.unstable_headerLeftItems()[0] : options.headerLeft().props;
    close.onPress();
    assert.deepEqual(calls, [route, route, "back"]);
  }
});

test("account and subscription open the same ChatGPT sheet on iOS and Android", () => {
  const route = "chatgpt-connection";
  const load = modules();
  assert.ok(load("src/app/signedInNavigation.ts").isSignedInStackScreen(route));
  assert.equal(load("src/lib/appScreenLabels.ts").getAppScreenLabel(route), "ChatGPT 연결");
  for (const os of ["ios", "android"]) {
    const calls = [];
    const navigation = {
      isFocused: () => true,
      navigate: (name) => calls.push(name),
      popTo: (name) => calls.push(name),
      goBack: () => calls.push("back"),
    };
    const chatGpt = { connection: { status: "free" }, refresh: () => {} };
    const screen = (name, disabled = false) =>
      navigator(undefined, { chatGpt, disabled }, os).props.children.find(
        (s) => s.props.name === name,
      ).props;
    for (const name of ["account", "subscription"]) {
      screen(name, true).children({ navigation }).props.onOpenChatGpt();
      screen(name).children({ navigation }).props.onOpenChatGpt();
    }
    const sheet = screen(route);
    const options = sheet.options({ navigation });
    assert.equal(options.presentation, "formSheet");
    assert.equal(options.headerBackVisible, false);
    assert.equal(options.sheetGrabberVisible, true);
    const content = sheet.children({ navigation });
    assert.equal(content.props.connection, chatGpt.connection);
    assert.equal(content.props.onRefresh, chatGpt.refresh);
    content.props.onOpenPlus();
    const close = os === "ios" ? options.unstable_headerLeftItems()[0] : options.headerLeft().props;
    close.onPress();
    navigation.isFocused = () => false;
    screen("account").children({ navigation }).props.onOpenChatGpt();
    assert.deepEqual(calls, [route, route, "subscription", "back"]);
  }
});

test("only the active sheet owns its tutorial and chart details never inherit it", () => {
  for (const tutorialSheet of [undefined, "charts", "assets"]) {
    const tree = navigator(undefined, {
      tutorialSheet,
      ledgerState: { currentChartMonth: { key: "all", scope: "all" } },
    });
    const content = (name, params) =>
      tree.props.children
        .find((s) => s.props.name === name)
        .props.children({ route: { name, params }, navigation: { setOptions() {} } });
    for (const name of ["charts", "assets"]) {
      const screen = content(name);
      const guide = (name === "charts" ? screen.props.children : screen).props.tutorial;
      assert.equal(Boolean(guide), tutorialSheet === name);
      if (guide) assert.equal(guide.props.screen, name);
      if (guide && name === "charts") assert.equal(guide.props.allPeriods, true);
    }
    const detail = content("charts", { reportCategoryFilter: {} });
    assert.equal(detail.props.children.props.tutorial, false);
    assert.equal(detail.props.children.props.showsBannerAd, false);
    assert.equal(detail.props.detail.props.tutorial, undefined);
  }
});

test("report details hide the chart without unmounting it and back restores the same chart", () => {
  const sheet = navigator().props.children.find((s) => s.props.name === "charts").props;
  const filter = {
    requestId: 1,
    bookId: "book",
    entryType: "expense",
    categories: [{ id: "food", label: "식비" }],
  };
  const route = { name: "charts", params: { reportCategoryFilter: filter } };
  let closed = 0;
  const navigation = {
    goBack: () => closed++,
    setParams: (params) => Object.assign(route.params, params),
  };
  const options = sheet.options({ route, navigation });
  assert.equal(options.presentation, "formSheet");
  assert.equal(options.headerTitle(), "header:all-entries");
  const render = () => {
    const content = sheet.children({ route });
    return content.type(content.props).props.children;
  };
  const [hidden, list] = render();
  assert.equal(hidden.type, "Activity");
  assert.equal(hidden.props.mode, "hidden");
  assert.equal(hidden.props.children.type, "ChartScreen");
  assert.equal(list.type, "AllEntriesScreen");
  assert.equal(list.props.reportCategoryFilter, filter);
  assert.equal(list.props.onCloseSearch, undefined);
  options.unstable_headerLeftItems()[0].onPress();
  assert.equal(closed, 0);
  const [visible, detail] = render();
  assert.equal(visible.type, hidden.type);
  assert.equal(visible.props.mode, "visible");
  assert.equal(visible.props.children.type, hidden.props.children.type);
  assert.equal(detail, null);
  options.unstable_headerRightItems()[0].onPress();
  assert.equal(closed, 1);
});

test("FAQ retains its route but no longer renders a second title in the content", () => {
  const faq = navigator().props.children.find((screen) => screen.props.name === "help-faq");
  assert.equal(faq.props.children().props.screenTitle, null);
});

test("the calendar summary menu applies a selected day before activating its custom period", () => {
  const changes = [];
  const tree = navigator(undefined, {
    onChangeCalendarSummaryMode: (value) => changes.push(value),
    onChangeCalendarSummaryBaseDay: (day) => changes.push(day),
  });
  const calendar = tree.props.children.find((screen) => screen.props.name === "calendar");
  const home = calendar.props.children({ navigation: { setOptions() {} } });
  home.props.onSelectSummaryMode("all");
  assert.deepEqual(changes, ["all"]);
  home.props.onSelectSummaryMode("selected-month");
  assert.deepEqual(changes, ["all"]);
  home.props.onSelectSummaryMode("selected-month", 15);
  assert.deepEqual(changes, ["all", 15, "selected-month"]);
});

test("help leads to both FAQ and supporter packages without triggering a purchase", () => {
  const events = [];
  const screens = navigator(undefined, { onPurchaseSupportPackage: () => events.push("purchase") })
    .props.children;
  const help = screens.find((screen) => screen.props.name === "help");
  const view = help.props.children({ navigation: { navigate: (screen) => events.push(screen) } });
  view.props.onOpenSupport();
  view.props.onOpenFaq();
  assert.deepEqual(events, ["support", "help-faq"]);
  assert.ok(screens.some((screen) => screen.props.name === "support"));
});

test("book sharing remains a child screen rendered by the shared management view", () => {
  const screen = navigator(undefined, { renderLedgerBooks: () => "books" }).props.children.find(
    (screen) => screen.props.name === "share",
  );
  assert.equal(screen.props.children(), "books");
});

test("calendar starts without animation and child screens retain their transitions", () => {
  const tree = navigator();
  const options = (name) => tree.props.screenOptions({ route: { name } });
  assert.equal(options("calendar").animation, "none");
  for (const name of [
    "all-entries",
    "all-menu",
    "help",
    "help-faq",
    "account",
    "subscription",
    "share",
  ]) {
    assert.equal(options(name).animation, "slide_from_right");
  }
});

test("back transitions dismiss the keyboard without cancelling autofocus when opening a screen", () => {
  let dismissals = 0;
  const tree = navigator(() => dismissals++);
  tree.props.screenListeners.transitionStart({ data: { closing: false } });
  assert.equal(dismissals, 0);
  tree.props.screenListeners.transitionStart({ data: { closing: true } });
  assert.equal(dismissals, 1);
});

test("stack navigation never triggers a deferred entry ad", () => {
  const tree = navigator();
  assert.equal(tree.props.screenListeners.transitionEnd, undefined);
  assert.ok(tree.props.children.every((item) => item.props.name !== "entry-sheet"));
});

test("the year view keeps Today separate and each shortcut respects disabled state", () => {
  const load = modules({
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      Text: "Text",
      Pressable: "Button",
      useWindowDimensions: () => ({ width: 390, fontScale: 1 }),
      StyleSheet: { create: (styles) => styles },
    },
    "react-native-safe-area-context": {
      useSafeAreaInsets: () => ({ bottom: 34, left: 0, right: 0 }),
    },
    "./LedgerEntryAddButton": { LedgerEntryAddButton: "Add" },
    "./AppIcons": { MaterialCommunityIcons: "Icon" },
    "expo-glass-effect": { isLiquidGlassAvailable: () => false },
  });
  const { AppBottomNavigation } = load("src/components/AppBottomNavigation.tsx");
  const { FooterTabBarUi } = load("src/constants/menu.ts");
  const selected = [];
  for (const activeScreen of ["calendar", "charts", "assets"]) {
    for (const [disabled, isTodaySelected] of [
      [false, false],
      [false, true],
      [true, false],
      [true, true],
    ]) {
      selected.length = 0;
      const root = AppBottomNavigation({
        activeScreen,
        disabled,
        isTodaySelected,
        onSelect: (screen) => selected.push(screen),
      });
      assert.equal(root.props.pointerEvents, "box-none");
      assert.equal(root.props.style[0].justifyContent, "space-between");
      const [todayElement, group] = root.props.children.props.children;
      const today = todayElement.type(todayElement.props);
      assert.equal(today.props.children.props.children, "오늘");
      const todayStyle = Object.assign({}, ...today.props.style({}));
      assert.equal(todayStyle.borderRadius, FooterTabBarUi.buttonSize / 2);
      const todayDisabled = disabled || isTodaySelected;
      assert.equal(today.props.accessibilityState.disabled, todayDisabled);
      assert.equal(
        today.props.style({}).some((style) => style?.opacity === FooterTabBarUi.disabledOpacity),
        todayDisabled,
      );
      const groupElement = group.type(group.props);
      const fallback = groupElement.type(groupElement.props);
      assert.equal(fallback.type, "View");
      assert.equal(
        Object.assign({}, ...fallback.props.style).borderRadius,
        FooterTabBarUi.buttonSize / 2,
      );
      const buttons = fallback.props.children[2].map((button) => button.type(button.props));
      assert.deepEqual(
        Array.from(buttons, (button) => button.props.accessibilityLabel),
        ["분석", "자산"],
      );
      assert.deepEqual(
        Array.from(buttons, (button) => button.props.accessibilityState.selected),
        [activeScreen === "charts", activeScreen === "assets"],
      );
      assert.ok(buttons.every((button) => button.props.children.type === "Icon"));
      for (const button of [today, ...buttons]) {
        assert.equal(button.props.disabled, button === today ? todayDisabled : disabled);
        assert.equal(button.props.style({})[0].height, 44);
        button.props.onPress();
      }
      assert.deepEqual(
        selected,
        disabled ? [] : isTodaySelected ? ["charts", "assets"] : ["calendar", "charts", "assets"],
      );
    }
  }
});

test("only a search tap replaces the title bar and focuses the input", () => {
  const tree = navigator();
  const entries = tree.props.children.find((screen) => screen.props.name === "all-entries");
  let closed = 0;
  const navigation = { goBack: () => closed++ };
  for (const params of [
    undefined,
    { reportCategoryFilter: { requestId: 1 } },
    { autoFocusSearch: true },
  ]) {
    const route = { name: "all-entries", params };
    const options = tree.props.screenOptions({ route });
    const screen = entries.props.children({ route, navigation });
    assert.equal(options.headerRight, undefined);
    assert.equal(options.unstable_headerRightItems, undefined);
    assert.equal(screen.props.reportCategoryFilter, params?.reportCategoryFilter);
    if (params?.autoFocusSearch) {
      assert.equal(options.headerShown, false);
      assert.equal(options.animation, "none");
      screen.props.onCloseSearch();
    } else {
      assert.equal(options.headerShown, true);
      assert.equal(options.headerBackVisible, true);
      assert.equal(screen.props.onCloseSearch, undefined);
    }
  }
  assert.equal(closed, 1);
});

test("the calendar always has manual add while search only receives the clipboard suggestion", () => {
  const entryAppend = { selectedDate: "2026-12-21", disabled: false, onAdd() {} };
  for (const clipboardSuggestion of [null, jsx("Offer", {})]) {
    const tree = navigator(undefined, { entryAppend, clipboardSuggestion });
    const screen = (name) =>
      tree.props.children
        .find((s) => s.props.name === name)
        .props.children({
          route: { name },
          navigation: { setOptions() {} },
        });
    const home = screen("calendar");
    const search = screen("all-entries");
    assert.equal(home.props.entryAppend, entryAppend);
    assert.equal(home.props.clipboardSuggestion, clipboardSuggestion);
    assert.equal(search.props.clipboardSuggestion, clipboardSuggestion);
    assert.equal(search.props.entryAppend, undefined);
  }
});

test("the home list receives the same date selection handler as the calendar", () => {
  const onSelectCalendarDate = () => {};
  const tree = navigator(undefined, { onSelectCalendarDate });
  const home = tree.props.children
    .find((route) => route.props.name === "calendar")
    .props.children({ navigation: { setOptions() {} } });
  assert.equal(home.props.onSelectCalendarDate, onSelectCalendarDate);
  assert.equal(home.props.screenTitle, undefined);
});

test("developer contact opens as a native form sheet with a close control", () => {
  const screen = navigator().props.children.find(
    (screen) => screen.props.name === "contact-support",
  );
  let closed = 0;
  const options = screen.props.options({ navigation: { goBack: () => closed++ } });
  assert.equal(options.presentation, "formSheet");
  assert.equal(options.animation, "slide_from_bottom");
  assert.equal(options.headerBackVisible, false);
  assert.equal(options.sheetGrabberVisible, true);
  const close = options.unstable_headerLeftItems()[0];
  assert.equal(close.icon.name, "xmark");
  close.onPress();
  assert.equal(closed, 1);
});
