const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const { buildYearMonths, getDayInMonth, getMonthPosition, getYearGrid, getYearZoom } = modules()(
  "src/utils/yearCalendar.ts",
);
const { YearCalendarUi } = modules()("src/constants/yearCalendar.ts");
const { homeFooterInset } = modules()("src/constants/menu.ts");
const safeInsets = { top: 47, bottom: 34 };
const viewport = { x: 0, y: 95, width: 390, height: 680 };
const yearGap = homeFooterInset(safeInsets.bottom) - safeInsets.bottom;
const frame = { x: 8, y: 131, width: 374, height: 306 };
const jsx = (type, props, key) => ({ type, props, key });
const flatten = (node) =>
  Array.isArray(node)
    ? node.flatMap(flatten)
    : node?.props
      ? [node, ...flatten(node.props.children)]
      : [];
const layoutTolerance = 0.001;
const almostEqual = (actual, expected) =>
  assert.ok(Math.abs(actual - expected) < layoutTolerance, `${actual} != ${expected}`);

test("annual calendars include every local date once and reset today's marker across years", () => {
  for (const [year, count] of [
    [1900, 365],
    [2000, 366],
    [2027, 365],
    [2028, 366],
    [2100, 365],
  ]) {
    const months = buildYearMonths(year);
    assert.equal(months.length, 12);
    assert.equal(months[1].days.length, count === 366 ? 29 : 28);
    let dayOfYear = 1;
    for (const [index, { date, days }] of months.entries()) {
      assert.equal(date.getFullYear(), year);
      assert.equal(date.getMonth(), index);
      for (const day of days) {
        const expected = new Date(year, 0, dayOfYear++);
        assert.equal(expected.getMonth(), index);
        assert.equal(expected.getDate(), day);
        assert.equal(getDayInMonth(expected, date), day);
        assert.equal(getDayInMonth(new Date(year - 1, index, 1), date), null);
      }
    }
    assert.equal(dayOfYear - 1, count);
  }
});

test("each year fits three columns and four rows below its title, preserving short-screen legibility", () => {
  for (const [width, height] of [
    [320, 472],
    [360, 535],
    [390, 680],
    [430, 740],
    [720, 920],
    [720, 270],
  ]) {
    const grid = getYearGrid({ ...viewport, width, height }, 11);
    const positions = Array.from({ length: 12 }, (_, i) => getMonthPosition(grid, i));
    assert.equal(new Set(positions.map(({ left }) => left)).size, 3);
    assert.equal(new Set(positions.map(({ top }) => top)).size, 4);
    for (const [i, { left, top }] of positions.entries()) {
      assert.ok(left >= 0 && left + grid.width <= width);
      assert.ok(top >= 0 && top + grid.height <= grid.contentHeight + layoutTolerance);
      if (i % 3) assert.ok(left > positions[i - 1].left + grid.width);
      if (i >= 3) assert.ok(top > positions[i - 3].top + grid.height);
    }
    if (height === 270) assert.ok(grid.contentHeight > height);
    else almostEqual(grid.contentHeight, height);
    for (const [index, position] of positions.entries()) {
      const { initialOffset } = getYearGrid({ ...viewport, width, height }, index);
      assert.ok(initialOffset.y <= position.top);
      assert.ok(initialOffset.y + height >= position.top + grid.height - layoutTolerance);
    }
    assert.equal(grid.cells.length, 6 * 7);
    assert.equal(grid.cells[0].top, grid.monthTitle.lineHeight);
    const lastCell = grid.cells.at(-1);
    almostEqual(lastCell.top + lastCell.height, grid.height);
    for (const cell of grid.cells) {
      assert.ok(cell.left + cell.width <= grid.width);
      assert.ok(cell.top + cell.height <= grid.height + layoutTolerance);
      assert.ok(grid.marker.width <= Math.min(cell.width, cell.height));
    }
  }
});

test("the zoom center projects each tapped tile back onto the monthly calendar even after scrolling", () => {
  for (const box of [viewport, { x: 152, y: 65, width: 720, height: 310 }]) {
    const grid = getYearGrid(box, 0, frame);
    const scrollY = grid.contentHeight - box.height;
    for (let index = 0; index < 12; index++) {
      const { left, top } = getMonthPosition(grid, index);
      const { scale, translateX, translateY } = getYearZoom(grid, index, scrollY);
      const x = (left + grid.width / 2 - box.width / 2) * scale + box.width / 2;
      const rowCenter = grid.contentHeight / 2;
      const y = (top + grid.height / 2 - rowCenter) * scale + rowCenter - scrollY;
      almostEqual(x + box.x + translateX, frame.x + frame.width / 2);
      almostEqual(y + box.y + translateY, frame.y + frame.height / 2);
      almostEqual(grid.width * scale, frame.width);
    }
  }
});

function mountYear(reduceMotion = false, monthIndex = 1) {
  const state = hooks();
  const actions = [];
  const animations = [];
  const heatmapRequests = [];
  let unsubscribed = false;
  let focused = true;
  let handleBack;
  const jumps = [];
  let changeMotion;
  const load = modules({
    react: {
      ...state.react,
      useLayoutEffect: state.react.useEffect,
      memo: (component) => component,
      useImperativeHandle: (ref, create) => {
        ref.current = create();
      },
    },
    "@react-navigation/native": { useIsFocused: () => focused },
    "react-native-safe-area-context": { useSafeAreaInsets: () => safeInsets },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "src/components/ModalCloseButton.tsx": { ModalCloseButton: "Close" },
    "src/lib/yearCalendarExpenses.ts": {
      fetchYearHeatmap: (bookId, year, signal) =>
        new Promise((resolve) => heatmapRequests.push({ bookId, year, signal, resolve })),
    },
    "react-native": {
      View: "View",
      Text: "Text",
      BackHandler: {
        addEventListener: (event, callback) => {
          assert.equal(event, "hardwareBackPress");
          assert.equal(handleBack, undefined);
          handleBack = callback;
          return {
            remove: () => {
              handleBack = undefined;
            },
          };
        },
      },
      Pressable: "Pressable",
      ScrollView: "Years",
      StyleSheet: { create: (styles) => styles, absoluteFill: { position: "absolute" } },
      Easing: { inOut: (value) => value, cubic: "cubic" },
      Animated: {
        View: "Animated",
        Value: class {
          setValue(value) {
            this.value = value;
          }
          interpolate(config) {
            return config;
          }
        },
        timing: (_, config) => ({
          start: (complete) => animations.push({ ...config, complete }),
          stop() {},
        }),
      },
      AccessibilityInfo: {
        isReduceMotionEnabled: async () => reduceMotion,
        addEventListener: (event, callback) => {
          assert.equal(event, "reduceMotionChanged");
          changeMotion = callback;
          return {
            remove() {
              unsubscribed = true;
            },
          };
        },
      },
    },
  });
  const { HomeYearCalendar } = load("src/components/homeScreen/HomeYearCalendar.tsx");
  const props = {
    ref: { current: null },
    headerHeight: viewport.y,
    initialMonth: new Date(2028, monthIndex, 1),
    heatmap: null,
    monthRef: { current: { getBoundingClientRect: () => frame } },
    todayIsoDate: "2028-12-01",
    onListLayout() {},
    onSelectMonth: (date) => actions.push([date.getFullYear(), date.getMonth() + 1]),
    onClose: () => actions.push("close"),
  };
  const render = () => flatten(state.render(() => HomeYearCalendar(props)));
  const find = (type) => render().find((item) => item.type === type)?.props;
  const layout = (box) => {
    const pane = render().find(({ type, props }) => type === "View" && props.onLayout).props;
    pane.ref.current = { getBoundingClientRect: () => box };
    pane.onLayout({ nativeEvent: { layout: { ...box, x: 0, y: 0 } } });
  };
  const list = () => find("Years");
  const years = () => Array.from(list().children, (slot) => slot.key);
  const yearLayer = (year) => list().children.find((slot) => slot.key === year)?.props.children;
  const yearNode = (year) => yearLayer(year)?.props.children;
  const section = (year) => {
    const item = yearNode(year);
    const view = item.type(item.props);
    const [heading, tiles] = view.props.children;
    return {
      height: view.props.style.height,
      heading: heading.props,
      months: Array.from(tiles, (tile) => tile.type(tile.props).props),
    };
  };
  const signal = (offset) => list().onScroll({ nativeEvent: { contentOffset: { y: offset } } });
  const scroll = (offset) => {
    list().onScrollBeginDrag();
    signal(offset);
  };
  const showYear = (year) => {
    const first = years()[0];
    const height = list().children[0].props.style.height;
    scroll((year - first) * height);
  };
  const transform = (year = years()[3]) =>
    Object.assign({}, ...yearLayer(year).props.style).transform;
  layout(viewport);
  list().ref.current = {
    scrollTo: ({ y, animated }) => jumps.push({ offset: y, animated }),
  };
  return {
    jumps,
    back: () => handleBack?.(),
    focus(value) {
      focused = value;
      render();
    },
    actions,
    animations,
    heatmapRequests,
    props,
    find,
    list,
    section,
    years,
    yearNode,
    signal,
    showYear,
    scroll,
    transform,
    layout,
    changeMotion,
    unmount() {
      state.unmount();
      assert.ok(unsubscribed);
      assert.equal(handleBack, undefined);
    },
  };
}

test("years form one continuous vertical list with centered headings and no paging or close controls", async () => {
  const app = mountYear(true);
  await Promise.resolve();
  const list = app.list();
  assert.deepEqual(app.years(), [2025, 2026, 2027, 2028, 2029, 2030, 2031]);
  assert.equal(list.children.filter((slot) => slot.props.children).length, 3);
  assert.ok(list.children.every((slot) => slot.props.collapsable === false));
  assert.equal(list.maintainVisibleContentPosition.minIndexForVisible, 0);
  assert.equal(list.contentOffset.y, 3 * viewport.height);
  assert.equal(list.scrollEnabled ?? true, true);
  assert.equal(list.showsVerticalScrollIndicator, false);
  assert.equal(typeof list.onLayout, "function");
  assert.equal(list.horizontal ?? false, false);
  assert.equal(list.pagingEnabled ?? false, false);
  assert.equal(list.snapToInterval, undefined);
  assert.equal(list.snapToOffsets, undefined);
  assert.equal(app.find("Pressable"), undefined);
  assert.equal(app.find("Text"), undefined);
  assert.equal(app.find("Close"), undefined);
  for (const delta of [-1, 0, 1]) {
    const index = 3 + delta;
    const year = app.years()[index];
    assert.equal(year, 2028 + delta);
    const { heading, months, height } = app.section(year);
    assert.equal(heading.style.alignItems, "center");
    assert.equal(heading.children.props.accessibilityRole, "header");
    assert.equal(heading.children.props.children, `${year}년`);
    const { style, maxFontSizeMultiplier } = heading.children.props;
    const { fontSize, lineHeight } = Object.assign({}, ...style);
    assert.equal(fontSize, 28);
    assert.ok(lineHeight * maxFontSizeMultiplier <= heading.style.height);
    assert.equal(months.length, 12);
    assert.equal(getMonthPosition(getYearGrid(viewport, 1), 0).top, heading.style.height);
    assert.equal(height, list.children[index].props.style.height);
    assert.equal(height, viewport.height);
  }
  app.scroll(list.contentOffset.y - viewport.height / 3);
  assert.deepEqual(app.actions, []);
  app.unmount();
});

test("the scroll view passes behind both rows of buttons while fitting and zooming between them", async () => {
  const app = mountYear(true);
  await Promise.resolve();
  const grid = app.find("View").children.props;
  const { marginTop, marginBottom } = Object.assign({}, ...grid.style);
  assert.equal(marginTop, 47);
  assert.equal(marginBottom, 34);
  const [list, measure] = grid.children;
  assert.equal(list.type, "Years");
  assert.equal(list.props.contentInsetAdjustmentBehavior, "never");
  assert.equal(list.props.automaticallyAdjustContentInsets, false);
  const { paddingTop } = list.props.contentContainerStyle;
  assert.equal(marginTop + paddingTop, viewport.y);
  assert.equal(measure.props.pointerEvents, "none");
  const fit = Object.assign({}, ...measure.props.style);
  assert.equal(fit.position, "absolute");
  assert.equal(fit.top, paddingTop);
  const { height, months } = app.section(2028);
  assert.equal(height, viewport.height);
  const last = Object.assign({}, ...months[11].style({ pressed: false }));
  const gap = height - last.top - last.height;
  // At rest neither December of the previous year nor the next heading peeks through.
  assert.ok(gap >= paddingTop);
  assert.ok(gap + marginBottom >= homeFooterInset(marginBottom));
  assert.equal(list.props.contentOffset.y, height * YearCalendarUi.yearsOnEachSide);
  app.unmount();
});

test("navigation ignores zero offsets during detach and restores the year and fraction after returning", async () => {
  const app = mountYear(true);
  await Promise.resolve();
  app.showYear(2030.25);
  assert.deepEqual(app.years(), [2027, 2028, 2029, 2030, 2031, 2032, 2033]);
  const savedY = viewport.height * 3.25;
  const originalOffset = app.list().contentOffset;
  for (const destination of ["charts", "assets", "search", "menu"]) {
    app.focus(false);
    const count = app.jumps.length;
    app.signal(0);
    app.signal(viewport.height);
    assert.equal(app.back(), undefined);
    assert.equal(app.jumps.length, count);
    app.focus(true);
    assert.deepEqual(app.jumps.at(-1), { offset: savedY, animated: false }, destination);
    app.signal(0);
    assert.equal(app.jumps.at(-1).offset, savedY);
    app.layout(viewport);
    assert.equal(app.list().contentOffset, originalOffset);
    assert.equal(app.jumps.at(-1).offset, savedY);
    assert.equal(app.years()[3], 2030);
    assert.deepEqual(app.actions, []);
  }
  app.showYear(2028.25);
  assert.equal(app.years()[3], 2028);
  app.unmount();
});

test("one continuous drag rolls the seven slots both ways without a programmatic scroll", () => {
  const app = mountYear(true);
  const initialList = app.list();
  initialList.onScrollBeginDrag();
  let top = 2028;
  for (const step of [0.25, -0.25]) {
    for (let i = 0; i < 48; i++) {
      top += step;
      const before = app.years()[0];
      app.signal((top - before) * viewport.height);
      const years = app.years();
      assert.equal(years.length, 7);
      assert.ok(app.yearNode(Math.floor(top)));
      assert.ok(app.yearNode(Math.ceil(top)));
      // The native scroll view reports its adjusted offset after years move at the head.
      if (before !== years[0]) app.signal((top - years[0]) * viewport.height);
      assert.equal(app.list().contentOffset, initialList.contentOffset);
    }
  }
  assert.deepEqual(app.jumps, []);
  assert.deepEqual(app.actions, []);
  app.unmount();
});

test("leaving during the heatmap delay never reloads the old year on return", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const app = mountYear(true);
  app.props.heatmap = { bookId: "book", preview: new Map() };
  app.list();
  app.showYear(2030.25);
  app.focus(false);
  app.signal(0);
  t.mock.timers.tick(YearCalendarUi.heatmapDelayMs);
  assert.ok(app.heatmapRequests[0].signal.aborted);
  app.focus(true);
  app.signal(0);
  t.mock.timers.tick(YearCalendarUi.heatmapDelayMs);
  app.list();
  assert.deepEqual(
    app.heatmapRequests.map(({ year }) => year),
    [2028, 2030],
  );
  app.unmount();
  assert.ok(app.heatmapRequests[1].signal.aborted);
});

test("Today scrolls nearby or recenters distant years and leaves the selected month unchanged", async () => {
  for (const reduced of [true, false]) {
    const app = mountYear(reduced);
    await Promise.resolve();
    assert.equal(app.find("View").style.position, "absolute");
    assert.equal(app.find("View").accessibilityViewIsModal, undefined);
    assert.equal(app.find("Inset"), undefined);
    app.showYear(2029);
    app.list();
    app.props.ref.current.scrollToToday();
    assert.deepEqual(app.jumps, [{ offset: 3 * viewport.height, animated: !reduced }]);
    app.showYear(2030);
    app.showYear(2032);
    assert.ok(!app.years().includes(2028));
    app.props.ref.current.scrollToToday();
    assert.equal(app.years()[3], 2028);
    assert.equal(app.list().contentOffset.y, 3 * viewport.height);
    const landscape = { ...viewport, height: 210 };
    app.layout(landscape);
    const grid = getYearGrid(landscape, 1, undefined, yearGap);
    for (const month of [0, 6, 11]) {
      app.props.todayIsoDate = `2031-${String(month + 1).padStart(2, "0")}-01`;
      app.list();
      app.props.ref.current.scrollToToday();
      app.list().onLayout();
      const relative = app.jumps.at(-1).offset - (2031 - app.years()[0]) * grid.contentHeight;
      const { top } = getMonthPosition(grid, month);
      assert.ok(relative <= top && top + grid.height <= relative + landscape.height - yearGap);
    }
    assert.deepEqual(app.actions, []);
    const count = app.jumps.length;
    assert.equal(app.back(), true);
    app.props.ref.current.scrollToToday();
    assert.equal(app.jumps.length, count);
    app.unmount();
  }
});

test("only the dominant year loads, retaining the current year on ties and reusing loaded years", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const app = mountYear(true);
  const delay = YearCalendarUi.heatmapDelayMs;
  assert.ok(delay > 0);
  const show = (years, elapsed = delay) => {
    app.showYear(2028 + years);
    app.list();
    t.mock.timers.tick(elapsed);
    app.list();
  };
  const levels = (item) => app.yearNode(item)?.props.heatmap;
  const requested = () => app.heatmapRequests.map((request) => request.year);
  assert.deepEqual(requested(), []);
  app.props.heatmap = { bookId: "book", preview: new Map() };
  show(0);
  show(0.5);
  assert.deepEqual(requested(), [2028]);
  assert.equal(levels(2028), app.props.heatmap.preview);
  assert.equal(levels(2029), undefined);
  const complete = new Map([["2028-05", new Map([[1, 100]])]]);
  app.heatmapRequests[0].resolve(complete);
  await new Promise(setImmediate);
  assert.equal(levels(2028), complete);
  show(0.51, delay - 1);
  assert.deepEqual(requested(), [2028]);
  show(0.65, 1);
  show(0.5);
  assert.equal(levels(2028), undefined);
  assert.equal(levels(2029), app.props.heatmap.preview);
  assert.deepEqual(requested(), [2028, 2029]);
  show(2, delay - 1);
  show(3, delay - 1);
  show(4);
  assert.equal(app.heatmapRequests[1].signal.aborted, true);
  show(2, delay - 1);
  show(0);
  assert.equal(app.heatmapRequests[2].signal.aborted, true);
  assert.deepEqual(requested(), [2028, 2029, 2032]);
  assert.equal(levels(2028), complete);
  app.unmount();
});

test("annual months show dates directly below the title without weekday labels and mark only today", async () => {
  const app = mountYear(true);
  await Promise.resolve();
  const { months } = app.section(2028);
  const grid = getYearGrid(viewport, 1, undefined, yearGap);
  const days = (month) =>
    flatten(month.children).filter(
      (node) => node.type === "Text" && typeof node.props.children === "number",
    );
  const markers = (month) =>
    flatten(month.children).filter(
      ({ type, props }) => type === "View" && props.children?.type === "View",
    );
  assert.equal(months.flatMap(days).length, 366);
  for (const [index, month] of months.entries()) {
    const labels = flatten(month.children).filter(
      ({ type, props }) => type === "Text" && typeof props.children === "string",
    );
    assert.equal(labels.length, 1);
    assert.equal(labels[0].props.children, `${index + 1}월`);
    assert.equal(month.accessibilityRole, "button");
    assert.equal(month.accessibilityState?.selected, undefined);
    assert.doesNotMatch(month.accessibilityLabel, /선택한 날/);
    assert.equal(Object.assign({}, ...month.style({ pressed: false })).backgroundColor, undefined);
    for (const {
      props: { children: day, style },
    } of days(month)) {
      const { left, top } = Object.assign({}, ...style);
      almostEqual(left, grid.cells[new Date(2028, index, day).getDay()].left);
      const slot = new Date(2028, index, 1).getDay() + day - 1;
      almostEqual(top, grid.cells[slot].top);
    }
  }
  assert.equal(app.section(2027).months.flatMap(markers).length, 0);
  assert.equal(months.flatMap(markers).length, 1);
  assert.match(months[11].accessibilityLabel, /오늘 1일/);
  app.props.todayIsoDate = "2028-02-29";
  const february = app.section(2028).months[1];
  assert.match(february.accessibilityLabel, /오늘 29일/);
  const [marker] = markers(february);
  const dot = Object.assign({}, ...marker.props.children.props.style);
  const day = Object.assign({}, ...days(february).at(-1).props.style);
  assert.ok(dot.backgroundColor && dot.backgroundColor !== day.color);
  assert.equal(dot.borderWidth, undefined);
  assert.equal(dot.width, dot.borderRadius * 2);
  assert.equal(marker.props.style[1].left, day.left);
  assert.equal(marker.props.style[1].top, day.top);
  app.unmount();
});

test("opening any month keeps the scroll frame fixed and removes the content zoom when complete", async () => {
  for (let month = 0; month < 12; month++) {
    const app = mountYear(false, month);
    await Promise.resolve();
    const root = app.find("View");
    const grid = root.children;
    const [scroll] = grid.props.children;
    assert.equal(grid.type, "View");
    assert.equal(scroll.type, "Years");
    for (const style of [root.style, Object.assign({}, ...grid.props.style), scroll.props.style]) {
      assert.equal(style.transform, undefined);
      assert.equal(style.opacity, undefined);
    }
    for (const slot of scroll.props.children) {
      assert.equal(slot.props.style.transform, undefined);
      assert.equal(slot.props.style.height, viewport.height);
    }
    const zoom = app.transform(2028);
    const expected = getYearZoom(getYearGrid(viewport, month, frame, yearGap), month, 0);
    almostEqual(zoom[1].translateY.outputRange[0], expected.translateY);
    almostEqual(zoom[2].scale.outputRange[0], expected.scale);
    assert.equal(zoom[2].scale.outputRange[1], 1);
    app.animations[0].complete({ finished: true });
    for (const year of [2027, 2028, 2029]) assert.equal(app.transform(year), undefined);
    app.focus(false);
    app.focus(true);
    assert.equal(app.transform(2028), undefined);
    assert.equal(app.animations.length, 1);
    app.unmount();
  }
});

test("a partially visible year zooms from the tapped month, commits once, then closes", async () => {
  for (const [year, month, fraction] of [
    [2027, 11, -0.5],
    [2029, 0, 0.75],
  ]) {
    const app = mountYear();
    await Promise.resolve();
    const { contentOffset } = app.list();
    assert.equal(app.animations.length, 1);
    assert.equal(app.animations[0].toValue, 1);
    assert.equal(app.animations[0].useNativeDriver, true);
    app.animations[0].complete({ finished: true });
    app.scroll(contentOffset.y + fraction * viewport.height);
    const { months } = app.section(year);
    assert.deepEqual(app.actions, []);
    months[month].onPress();
    months[1].onPress();
    app.back();
    assert.deepEqual(app.actions, [[year, month + 1]]);
    const offset = (fraction - (year - 2028)) * viewport.height;
    const expected = getYearZoom(getYearGrid(viewport, 1, frame, yearGap), month, offset);
    const transform = app.transform(year);
    almostEqual(transform[0].translateX.outputRange[0], expected.translateX);
    almostEqual(transform[1].translateY.outputRange[0], expected.translateY);
    const neighbor = app.transform(2028);
    const spacing = (2028 - year) * viewport.height;
    almostEqual(
      neighbor[1].translateY.outputRange[0] - transform[1].translateY.outputRange[0],
      spacing * (expected.scale - 1),
    );
    assert.equal(app.animations.length, 2);
    assert.equal(app.animations[1].toValue, 0);
    app.animations[1].complete({ finished: true });
    assert.deepEqual(app.actions, [[year, month + 1], "close"]);
    app.unmount();
  }
});

test("a month visible only beside the floating controls still zooms from its own position", async () => {
  for (const [index, end] of [
    [2, "top"],
    [9, "bottom"],
  ]) {
    const app = mountYear(false, index);
    await Promise.resolve();
    const { contentOffset } = app.list();
    app.animations[0].complete({ finished: true });
    const grid = getYearGrid(viewport, index, frame, yearGap);
    const tile = getMonthPosition(grid, index);
    const delta = end === "top" ? tile.top + grid.height : tile.top - viewport.height + yearGap / 2;
    app.scroll(contentOffset.y + delta);
    app.section(2028).months[index].onPress();
    const zoom = app.transform(2028);
    almostEqual(zoom[1].translateY.outputRange[0], getYearZoom(grid, index, delta).translateY);
    app.unmount();
  }
});

test("Android back and accessibility escape leave the monthly selection untouched", async () => {
  for (const reduced of [true, false]) {
    const app = mountYear(reduced);
    if (!reduced) app.changeMotion(true);
    await Promise.resolve();
    const { contentOffset } = app.list();
    app.scroll(contentOffset.y - viewport.height);
    if (reduced) app.back();
    else app.find("View").onAccessibilityEscape();
    app.list();
    assert.deepEqual(app.actions, ["close"]);
    assert.equal(app.animations.length, 0);
    app.unmount();
  }
});

test("rotation retains the browsed year and dismissing from far away never zooms offscreen", async () => {
  const app = mountYear();
  await Promise.resolve();
  const { contentOffset } = app.list();
  app.scroll(contentOffset.y + 2.25 * viewport.height);
  const rotated = { x: 100, y: 44, width: 720, height: 305 };
  const pane = { x: 8, y: 92, width: 426, height: 310 };
  app.props.monthRef.current.getBoundingClientRect = () => pane;
  app.layout(rotated);
  const list = app.list();
  assert.equal(app.years()[3], 2030);
  const height = list.children[3].props.style.height;
  assert.ok(height > rotated.height);
  almostEqual(list.contentOffset.y, height * 3.25);
  const transform = app.transform();
  const grid = getYearGrid(rotated, 1, pane, yearGap);
  const expected = getYearZoom(grid, 1, grid.initialOffset.y);
  almostEqual(transform[2].scale.outputRange[0], expected.scale);
  app.back();
  assert.equal(app.transform(), undefined);
  app.animations.at(-1).complete({ finished: true });
  assert.deepEqual(app.actions, ["close"]);
  app.unmount();
});
