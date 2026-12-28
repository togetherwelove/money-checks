const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const safeTop = 24;
const toolbarHeight = 48;
const contentTop = safeTop + toolbarHeight;

test("the month stays fixed when it fits and scrolls only on overflow without replacing the list", () => {
  const harness = hooks();
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: { ...harness.react, useLayoutEffect: harness.react.useEffect },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: safeTop, bottom: 21 }) },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      ScrollView: "ScrollView",
      StyleSheet: { create: (value) => value },
    },
  });
  const { ResponsiveLayout } = load("src/constants/responsiveLayout.ts");
  const { HOME_FOOTER_CLEARANCE, homeFooterInset } = load("src/constants/menu.ts");
  const { HomeAdaptiveLayout } = load("src/components/homeScreen/HomeAdaptiveLayout.tsx");
  const calendar = { type: "Calendar", props: {} };
  const header = { type: "Summary", props: {} };
  const transactions = { type: "ScrollView", props: {} };
  let listTop;
  const render = (hidden = false) =>
    harness.render(() =>
      HomeAdaptiveLayout({
        hidden,
        contentTop,
        calendar,
        transactionHeader: header,
        renderTransactions: (_, topInset, bottomInset) => {
          listTop = topInset;
          assert.equal(hidden, false);
          assert.equal(bottomInset, HOME_FOOTER_CLEARANCE);
          return transactions;
        },
      }),
    );
  let root = render();
  for (const [width, height, split] of [
    [320, 640, false],
    [375, 900, false],
    [375, 520, false],
    [ResponsiveLayout.splitViewMinWidth - 1, 900, false],
    [667, 325, true],
    [728, 340, true],
    [ResponsiveLayout.splitViewMinWidth - 1, 520, true],
    [ResponsiveLayout.splitViewMinWidth, 600, true],
    [1024, 350, true],
    [375, 900, false],
  ]) {
    root.props.onLayout({ nativeEvent: { layout: { width, height } } });
    root = render();
    const [viewport, transactionPane, topFade, fade] = root.props.children;
    const calendarPane = viewport.props.children;
    const top = split ? toolbarHeight : 0;
    assert.equal(listTop, top);
    assert.equal(Boolean(topFade), split);
    if (topFade) {
      assert.equal(topFade.props.pointerEvents, "none");
      assert.equal(Object.assign({}, ...topFade.props.style).top, -top);
      assert.equal(calendarPane.props.style.marginTop, -top);
      assert.equal(calendarPane.props.style.marginBottom, -HOME_FOOTER_CLEARANCE);
      assert.equal(viewport.props.style[1].marginBottom, homeFooterInset(21));
    }
    const paneStyle = Object.assign({}, ...transactionPane.props.style);
    const edge = Object.assign({}, ...fade.props.style);
    assert.equal(paneStyle.marginTop, -top);
    assert.equal(paneStyle.paddingBottom, undefined);
    assert.equal(paneStyle.marginBottom + HOME_FOOTER_CLEARANCE, homeFooterInset(21));
    assert.equal(fade.props.pointerEvents, "none");
    assert.equal(edge.bottom, paneStyle.marginBottom);
    assert.match(edge.backgroundImage, /to bottom/);
    const calendarPadding = Object.assign({}, ...calendarPane.props.contentContainerStyle);
    assert.equal(calendarPadding.paddingBottom, split ? HOME_FOOTER_CLEARANCE : undefined);
    assert.equal(calendarPadding.paddingTop ?? 0, top);
    const [headerPane, transactionList] = transactionPane.props.children;
    assert.equal(root.type, "View");
    assert.equal(root.props.style[1]?.flexDirection, split ? "row" : undefined);
    assert.equal(calendarPane.type, "ScrollView");
    assert.equal(calendarPane.props.children, calendar);
    calendarPane.props.onContentSizeChange(width, 200 + top + (calendarPadding.paddingBottom ?? 0));
    assert.equal(render().props.children[0].props.children.props.scrollEnabled, false);
    calendarPane.props.onContentSizeChange(width, 480 + top + (calendarPadding.paddingBottom ?? 0));
    assert.equal(render().props.children[0].props.children.props.scrollEnabled, height < 600);
    assert.equal(transactionPane.type, "View");
    assert.equal(headerPane.type, "View");
    assert.equal(headerPane.props.children, header);
    assert.equal(transactionList, transactions);
    const background = render(true);
    assert.equal(Object.assign({}, ...background.props.style).opacity, 0);
    assert.equal(background.props.pointerEvents, "none");
    const [month, covered] = background.props.children;
    assert.equal(month.props.children.props.scrollEnabled, false);
    assert.equal(month.props.children.props.children, calendar);
    assert.equal(covered.props.children[0].props.children, header);
    assert.equal(covered.props.children[1], null);
    root = render();
    assert.equal(Object.assign({}, ...root.props.style).opacity, undefined);
    assert.equal(root.props.children[1].props.children[1], transactions);
  }
  harness.unmount();
});

test("the clipboard stays above the footer and scrolls with the list only when space runs out", () => {
  const harness = hooks();
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: { ...harness.react, useLayoutEffect: harness.react.useEffect },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: safeTop, bottom: 34 }) },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      View: "View",
      ScrollView: "ScrollView",
      StyleSheet: { create: (value) => value },
    },
  });
  const { HomeAdaptiveLayout } = load("src/components/homeScreen/HomeAdaptiveLayout.tsx");
  const { homeFooterInset, HOME_FOOTER_CLEARANCE } = load("src/constants/menu.ts");
  const { clipboardSuggestionRef } = load("src/lib/tutorialTargets.ts");
  const offer = jsx("Clipboard", {});
  const render = (clipboardSuggestion = offer, hidden = false) =>
    harness.render(() =>
      HomeAdaptiveLayout({
        clipboardSuggestion,
        contentTop,
        hidden,
        reservesBannerAdSpace: true,
        transactionHeader: "Banner",
        renderTransactions: (inline, topInset, bottomInset) =>
          jsx("List", { inline, topInset, bottomInset }),
      }),
    );
  const pane = (root) => root.props.children[1];
  const resize = (width, height) => {
    render().props.onLayout({ nativeEvent: { layout: { width, height } } });
    return render();
  };
  const normal = resize(390, 680);
  const [header, list, card] = pane(normal).props.children;
  assert.equal(header.props.children, "Banner");
  assert.equal(card.props.style.position, undefined);
  assert.equal(Object.assign({}, ...pane(normal).props.style).marginBottom, homeFooterInset(34));
  assert.equal(list.props.bottomInset, 0);
  assert.equal(list.props.inline, null);
  assert.equal(card.props.children, offer);
  assert.equal(card.props.ref, clipboardSuggestionRef);
  const limit = (root) => root.props.children[0].props.style[1].maxHeight;
  card.props.onLayout({ nativeEvent: { layout: { height: 120 } } });
  assert.ok(limit(render()) < limit(normal));
  assert.equal(pane(render()).props.children[1].props.bottomInset, 0);
  assert.equal(pane(render(null)).props.children[1].props.bottomInset, HOME_FOOTER_CLEARANCE);
  assert.equal(Object.assign({}, ...pane(render(null)).props.style).marginBottom, 34);
  assert.ok(limit(render(null)) > limit(normal));
  assert.equal(pane(render(null)).props.children[2], null);
  assert.equal(pane(render(offer, true)).props.children[2], null);
  const narrow = pane(resize(320, 280)).props.children;
  assert.equal(narrow[1].props.inline.props.children, offer);
  assert.equal(narrow[1].props.inline.props.ref, undefined);
  assert.equal(narrow[1].props.inline.props.style.position, undefined);
  assert.equal(narrow[1].props.bottomInset, HOME_FOOTER_CLEARANCE);
  assert.equal(narrow[2], null);
  const wide = pane(resize(844, 390)).props.children;
  assert.equal(wide[1].props.inline, null);
  assert.equal(wide[1].props.topInset, 0);
  assert.equal(wide[1].props.bottomInset, 0);
  assert.equal(wide[2].props.children, offer);
  harness.unmount();
});

test("the month stops growing at 480pt and the list takes the remaining width", () => {
  const load = modules();
  const { homeLayout } = load("src/utils/homeLayout.ts");
  const { ResponsiveLayout: ui } = load("src/constants/responsiveLayout.ts");
  assert.equal(ui.calendarMaxWidth, 480);
  const boundary = ui.calendarMaxWidth * 2 + ui.paneGap;
  for (const banner of [false, true]) {
    for (const width of [724, boundary - 2, boundary, boundary + 2, 1366]) {
      const layout = homeLayout({ width, height: 340 }, null, 21, banner);
      assert.equal(layout.columns, true);
      assert.equal(layout.calendar.width, Math.min((width - ui.paneGap) / 2, ui.calendarMaxWidth));
      assert.equal(layout.calendar.marginHorizontal, 0);
      assert.equal(layout.gap, ui.paneGap);
    }
  }
  const stacked = homeLayout({ width: 700, height: 980 }, null, 0, true);
  assert.equal(stacked.columns, false);
  assert.equal(stacked.calendar.maxWidth, ui.calendarMaxWidth);
  assert.equal(stacked.calendar.alignSelf, "center");
});

test("the transaction pane fits a whole banner and the footer in short and resizable windows", () => {
  const load = modules();
  const { homeLayout } = load("src/utils/homeLayout.ts");
  const { homeFooterInset } = load("src/constants/menu.ts");
  const { BannerAdLayout: ad } = load("src/constants/ads.ts");
  const { AppLayout } = load("src/constants/layout.ts");
  for (const width of [320, 375, 428, 500, 568, 616, 617, 640, 667, 726, 768, 1024, 1366]) {
    for (const height of [240, 280, 346, 530, 680, 1024]) {
      for (const bottom of [0, 21, 34]) {
        const layout = homeLayout({ width, height }, null, bottom, true);
        const footer = homeFooterInset(bottom);
        assert.ok(layout.calendarLimit > 0);
        if (layout.columns) {
          const right = width - layout.gap - layout.calendar.width - AppLayout.dividerWidth;
          assert.ok(right >= ad.width);
          assert.equal(layout.calendar.marginBottom, footer);
          assert.equal(layout.calendarLimit, height - footer);
        } else {
          assert.equal(layout.calendar.maxHeight, layout.calendarLimit);
          const list = height - layout.calendarLimit - ad.height - AppLayout.compactGap - footer;
          assert.ok(list >= 44, `${width}x${height}, inset ${bottom}, list ${list}`);
        }
      }
    }
  }
});

test("resizing reveals a clipped selected week but leaves a visible selection and manual scroll alone", () => {
  const ui = hooks();
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: { ...ui.react, useLayoutEffect: ui.react.useEffect },
    "react-native-safe-area-context": { useSafeAreaInsets: () => ({ top: safeTop, bottom: 21 }) },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": { View: "View", ScrollView: "Scroll", StyleSheet: { create: (s) => s } },
  });
  const { HomeAdaptiveLayout } = load("src/components/homeScreen/HomeAdaptiveLayout.tsx");
  const offsets = [];
  let y = 333;
  const selectedWeekRef = { current: { getBoundingClientRect: () => ({ y, height: 48 }) } };
  let selectedDate = "2027-01-31";
  const render = () =>
    ui.render(() =>
      HomeAdaptiveLayout({
        selectedDate,
        selectedWeekRef,
        contentTop,
        renderTransactions: () => "list",
      }),
    );
  const root = render();
  const viewport = root.props.children[0].props;
  viewport.ref.current = { getBoundingClientRect: () => ({ y: 45, height: 263 }) };
  const month = viewport.children.props;
  const scroll = {
    scrollTop: 0,
    scrollTo: ({ y, animated }) => {
      assert.equal(animated, false);
      offsets.push(y);
      scroll.scrollTop = y;
    },
  };
  month.ref.current = scroll;
  month.onContentSizeChange(390, 406);
  const resize = (width, height) => {
    root.props.onLayout({ nativeEvent: { layout: { width, height } } });
    render();
  };
  resize(390, 720);
  assert.deepEqual(offsets, []);
  resize(724, 340);
  assert.deepEqual(offsets, [73]);
  y = 130;
  selectedDate = "2027-01-17";
  render();
  scroll.scrollTop = 100;
  y = 5;
  render();
  assert.deepEqual(offsets, [73]);
  selectedDate = "2027-01-01";
  render();
  assert.deepEqual(offsets, [73, 60]);
  resize(390, 720);
  assert.deepEqual(offsets, [73, 60, 0]);
  ui.unmount();
});

test("Duo uses the actual division relative to the safe navigation viewport in both poses", () => {
  const load = modules();
  const { homeLayout } = load("src/utils/homeLayout.ts");
  const { localDivision, singlePanePadding } = load("src/utils/windowDivision.ts");
  const frame = { x: 48, y: 64, width: 706, height: 650 };
  const fold = { x: 390, y: 0, width: 18, height: 740 };
  const book = localDivision(frame, fold);
  const columns = homeLayout(frame, book, 20, true);
  assert.equal(columns.columns, true);
  assert.equal(columns.calendar.width + frame.x, fold.x);
  assert.equal(columns.gap, fold.width);
  const wideFrame = { ...frame, width: 1200 };
  const wideBook = localDivision(wideFrame, { ...fold, x: 648 });
  const wide = homeLayout(wideFrame, wideBook, 20, true);
  assert.equal(wide.calendar.width, 480);
  assert.equal(wide.calendar.width + 2 * wide.calendar.marginHorizontal, wideBook.first);
  assert.equal(wide.gap, wideBook.gap);
  assert.equal(singlePanePadding(book).paddingLeft + frame.x, fold.x + fold.width);
  const horizontal = { x: 0, y: 340, width: 792, height: 24 };
  const tabletop = localDivision(frame, horizontal);
  const rows = homeLayout(frame, tabletop, 20, true);
  assert.equal(rows.columns, false);
  assert.equal(rows.calendar.height, 276);
  assert.equal(rows.calendar.maxWidth, 480);
  assert.equal(rows.calendar.alignSelf, "center");
  assert.equal(rows.calendarLimit + rows.gap + frame.y, horizontal.y + horizontal.height);
  assert.equal(singlePanePadding(tabletop).paddingBottom, frame.height - rows.calendarLimit);
  assert.equal(localDivision(frame, null), null);
  assert.equal(localDivision(frame, { ...fold, x: 840 }), null);
  assert.equal(localDivision(frame, { ...fold, y: 900 }), null);
});
