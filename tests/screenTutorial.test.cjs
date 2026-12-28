const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const jsx = (type, props, key) => ({ type, props, key });
const frame = { x: 0, y: 0, width: 390, height: 844 };
const insets = { top: 47, bottom: 34, left: 0, right: 0 };

function mount(screen, storage = new Map(), options = {}, tutorial = new Map()) {
  const ui = hooks();
  let back;
  const load = modules({
    react: ui.react,
    "src/contexts/AppGuides.ts": { useAppGuides: () => ({ tutorial }) },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native-safe-area-context": { SafeAreaProvider: "SheetBounds" },
    "react-native": {
      BackHandler: {
        addEventListener(event, callback) {
          assert.equal(event, "hardwareBackPress");
          back = callback;
          return {
            remove: () => {
              back = undefined;
            },
          };
        },
      },
      Modal: "Modal",
      ScrollView: "ScrollView",
      Pressable: "Pressable",
      Text: "Text",
      View: "View",
      StyleSheet: { create: (styles) => styles },
    },
    "../ActionButton": { ActionButton: "Action" },
    "./TutorialSpotlight": { TutorialSpotlight: "Spotlight" },
    "src/lib/appStorage.ts": {
      appStorage: {
        getItem: (key) => storage.get(key),
        setItem: (key, value) => storage.set(key, value),
      },
    },
  });
  const { ScreenTutorial } = load("src/components/tutorial/ScreenTutorial.tsx");
  function render() {
    const nodes = [];
    function visit(node) {
      if (Array.isArray(node)) return node.forEach(visit);
      if (!node?.props) return;
      nodes.push(node);
      visit(node.props.children);
    }
    visit(ui.render(() => ScreenTutorial({ screen, ...options })));
    return nodes;
  }
  return {
    get target() {
      return render().find((node) => node.type === "Spotlight")?.props.target;
    },
    get spotlightKey() {
      return render().find((node) => node.type === "Spotlight")?.key;
    },
    get description() {
      return render().find((node) => node.props.accessible)?.props.accessibilityLabel;
    },
    get modal() {
      return render().find((node) => node.type === "Modal");
    },
    get sheet() {
      return render().find((node) => node.type === "SheetBounds");
    },
    get back() {
      return back;
    },
    unmount: ui.unmount,
    press(label) {
      const button = render().find(
        ({ props }) =>
          props.onPress && (props.label === label || props.children?.props?.children === label),
      );
      assert.ok(button, label);
      button.props.onPress();
    },
  };
}

test("remote tutorial copy keeps fixed targets and disabled entry steps release the composer", () => {
  const storage = new Map();
  const changes = new Map([
    ["calendar.calendar", null],
    ["calendar.guestEntry", { title: "체험", body: "로그인 후 기록해요." }],
    ["calendar.unknown", { title: "추가하지 않음", body: "알 수 없는 위치" }],
    ["entry.entryType", null],
    ["entry.entryFields", null],
    ["entry.save", null],
  ]);
  const guest = mount("calendar", storage, { guest: true }, changes);
  assert.match(guest.description, /체험.*로그인 후 기록해요/);
  assert.match(guest.description, /2단계 중 1단계/);
  changes.set("calendar.guestEntry", null);
  assert.match(guest.description, /1단계 중 1단계/);
  let started = 0;
  const entry = mount(
    "entry",
    storage,
    {
      onFinish() {
        started++;
      },
    },
    changes,
  );
  assert.equal(entry.description, undefined);
  assert.equal(entry.back, undefined);
  assert.equal(started, 1);
  assert.equal(storage.size, 0);
});

test("each screen teaches its own controls once", () => {
  const routes = {
    calendar: ["calendar", "append", "tabs"],
    "all-entries": ["search", "filter"],
    charts: ["chart"],
    assets: ["assets"],
    "all-menu": ["sharing", "categories"],
    entry: ["entryType", "entryFields", "save"],
    share: ["copy", "join"],
  };
  const { isTutorialRoute } = modules()("src/lib/screenTutorial.ts");
  for (const name of ["entry", "entry-sheet", "account", "subscription", "login", "toString"]) {
    assert.equal(isTutorialRoute(name), false);
  }
  const storage = new Map();
  for (const [screen, targets] of Object.entries(routes)) {
    assert.equal(isTutorialRoute(screen), screen !== "entry");
    const guide = mount(screen, storage);
    const homeSheet = screen === "assets" || screen === "charts";
    assert.equal(Boolean(guide.modal), !homeSheet && screen !== "entry");
    assert.equal(Boolean(guide.sheet), homeSheet);
    for (const [index, target] of targets.entries()) {
      assert.equal(guide.target, target);
      assert.match(guide.description, new RegExp(`${index + 1}단계`));
      guide.press(index === targets.length - 1 ? "확인" : "다음");
    }
    assert.equal(guide.target, undefined);
    assert.equal(mount(screen, storage).target, undefined);
  }
  assert.equal(storage.size, Object.keys(routes).length);
});

test("leaving a sheet clears its back handler and only an explicit skip consumes the guide", () => {
  const storage = new Map();
  const first = mount("assets", storage);
  assert.equal(first.sheet.props.children.props.target, "assets");
  assert.equal(typeof first.back, "function");
  first.unmount();
  assert.equal(first.back, undefined);
  assert.equal(storage.size, 0);
  const reopened = mount("assets", storage);
  assert.equal(reopened.target, "assets");
  assert.equal(reopened.back(), true);
  assert.equal(reopened.target, undefined);
  assert.equal(reopened.back, undefined);
  assert.equal(mount("assets", storage).target, undefined);
  assert.equal(mount("charts", storage).target, "chart");
});

test("guest completion, skipping and system back only consume the current screen", () => {
  const storage = new Map([["ad-notice", "true"]]);
  const home = mount("calendar", storage, { guest: true });
  home.press("다음");
  assert.match(home.description, /로그인/);
  home.press("이전");
  assert.equal(home.target, "calendar");
  assert.equal(storage.size, 1);
  home.press("건너뛰기");
  assert.equal(mount("calendar", storage).target, undefined);
  const all = mount("all-entries", storage);
  assert.equal(all.target, "search");
  all.modal.props.onRequestClose();
  assert.equal(mount("all-entries", storage).target, undefined);
  assert.equal(mount("charts", storage).target, "chart");
  assert.equal(storage.get("ad-notice"), "true");
});

test("only available features are explained, including when access changes mid-tour", () => {
  const access = { canCopy: true };
  const share = mount("share", undefined, access);
  share.press("다음");
  access.canCopy = false;
  assert.equal(share.target, "join");
  assert.match(share.description, /1단계 중 1단계/);
  assert.equal(mount("share", undefined, access).target, "join");
  const home = mount("calendar", undefined, { canAdd: false });
  home.press("다음");
  assert.equal(home.target, "tabs");
  assert.match(home.description, /오늘.*분석과 자산/);
  const menu = mount("all-menu", undefined, { canAdd: false });
  assert.match(menu.description, /1단계 중 1단계/);
  const options = { clipboard: false };
  const clipboard = mount("calendar", undefined, options);
  clipboard.press("다음");
  const originalSpotlight = clipboard.spotlightKey;
  options.clipboard = true;
  assert.notEqual(clipboard.spotlightKey, originalSpotlight);
  assert.equal(clipboard.target, "append");
  assert.match(clipboard.description, /직접.*내역 추가.*복사한.*확인 후 추가/);
  assert.doesNotMatch(clipboard.description, /버튼 위|목록 아래/);
  assert.doesNotMatch(mount("charts", undefined, { allPeriods: true }).description, /좌우/);
});

test("storage errors still allow dismissal and prevent repeats during the current run", () => {
  const fail = () => {
    throw Error("storage unavailable");
  };
  const errors = [];
  const load = modules({
    "./appStorage": { appStorage: { getItem: fail, setItem: fail } },
    "./logAppError": { logAppError: (_scope, _error, context) => errors.push(context.step) },
  });
  const { hasSeenTutorial, finishTutorial } = load("src/lib/screenTutorial.ts");
  assert.equal(hasSeenTutorial("share"), false);
  finishTutorial("share");
  assert.equal(hasSeenTutorial("share"), true);
  assert.deepEqual(errors, ["read", "save"]);
});

test("a sheet origin, safe area and bottom tabs bound the hole without covering it", () => {
  const load = modules();
  const { tutorialLayout } = load("src/lib/screenTutorial.ts");
  const { TutorialUi: ui } = load("src/constants/screenTutorial.ts");
  const sheet = { ...frame, x: 150, y: 100, height: 640 };
  const save = { x: 480, y: 160, width: 44, height: 44 };
  const { area, hole } = tutorialLayout(sheet, save, insets, 0);
  assert.equal(hole.x, save.x - sheet.x - ui.highlightPadding);
  assert.equal(hole.y, save.y - sheet.y - ui.highlightPadding);
  assert.ok(hole.y + hole.height + ui.gap <= area.top);
  const footer = 83;
  const append = { x: 8, y: 710, width: 374, height: 70 };
  const bottom = tutorialLayout(frame, append, insets, footer);
  assert.equal(bottom.hole.y + bottom.hole.height, frame.height - footer);
  assert.ok(bottom.area.top + bottom.area.height + ui.gap <= bottom.hole.y);
  for (const missing of [null, { ...append, y: 900 }, { ...append, width: 0 }]) {
    assert.equal(tutorialLayout(frame, missing, insets, footer).hole, null);
  }
});

test("rotations, large calendars and small screens keep the explanation clear of the cutout", () => {
  const { tutorialLayout } = modules()("src/lib/screenTutorial.ts");
  for (const [width, height] of [
    [320, 568],
    [390, 844],
    [844, 390],
    [768, 1024],
  ]) {
    for (const y of [48, 120, 250, height - 104]) {
      for (const h of [44, 96, 332, 1000]) {
        const { area, hole } = tutorialLayout(
          { ...frame, width, height },
          { x: 8, y, width: width - 16, height: h },
          insets,
          0,
        );
        assert.ok(area.top >= insets.top);
        assert.ok(area.top + area.height <= height - insets.bottom);
        if (!hole) continue;
        assert.ok(hole.height > 0 && hole.width > 0);
        assert.ok(hole.y >= insets.top && hole.y + hole.height <= height - insets.bottom);
        assert.ok(area.top + area.height <= hole.y || area.top >= hole.y + hole.height);
      }
    }
  }
});

test("a short landscape sheet keeps side controls fully visible and clears both notches", () => {
  const load = modules();
  const { tutorialLayout } = load("src/lib/screenTutorial.ts");
  const { TutorialUi: ui } = load("src/constants/screenTutorial.ts");
  const landscape = { ...frame, width: 844, height: 390 };
  const safe = { top: 0, left: 47, right: 47, bottom: 21 };
  for (const x of [68, 732]) {
    const button = { x, y: 160, width: 44, height: 44 };
    const { hole, area } = tutorialLayout(landscape, button, safe, 0);
    assert.equal(hole.height, button.height + ui.highlightPadding * 2);
    assert.ok(area.left >= safe.left && area.right >= safe.right);
    assert.equal(landscape.width - area.left - area.right, ui.cardWidth);
    assert.ok(
      area.left >= hole.x + hole.width + ui.gap || landscape.width - area.right <= hole.x - ui.gap,
    );
  }
  const small = { ...frame, width: 320, height: 568 };
  const calendar = { x: 8, y: 104, width: 304, height: 320 };
  const { area, hole } = tutorialLayout(small, calendar, insets, 0);
  assert.equal(area.height, ui.preferredCardHeight);
  assert.ok(hole.height >= ui.actionHeight);
});

test("a collapsed landscape sheet keeps the summary visible beside its explanation", () => {
  const load = modules();
  const { tutorialLayout } = load("src/lib/screenTutorial.ts");
  const { TutorialUi: ui } = load("src/constants/screenTutorial.ts");
  const sheet = { x: 0, y: 154, width: 844, height: 236 };
  const safe = { top: 0, left: 44, right: 44, bottom: 21 };
  const summary = { x: 58, y: sheet.y + 14, width: 728, height: 120 };
  const { area, hole } = tutorialLayout(sheet, summary, safe, 0);
  assert.equal(hole.x, summary.x - ui.highlightPadding);
  assert.equal(hole.height, summary.height + ui.highlightPadding * 2);
  assert.ok(hole.width >= ui.actionHeight);
  assert.ok(hole.x + hole.width + ui.gap <= area.left);
  assert.equal(sheet.width - area.left - area.right, ui.cardWidth);
  assert.ok(area.right >= safe.right + ui.edge);
  assert.ok(area.top + area.height <= sheet.height - safe.bottom);
});

function measurementHarness(t, footer, safe = insets, getFold = () => null) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const ui = hooks();
  const load = modules({
    react: { ...ui.react, useLayoutEffect: ui.react.useEffect },
    "react-native": { useWindowDimensions: () => ({ fontScale: 1 }) },
    "react-native-safe-area-context": { useSafeAreaInsets: () => safe },
    "src/contexts/AppWindow.tsx": { useWindowDivision: getFold },
  });
  const { useTutorialTarget } = load("src/hooks/useTutorialTarget.ts");
  const {
    tutorialTargets: targets,
    calendarViewportRef,
    clipboardSuggestionRef,
  } = load("src/lib/tutorialTargets.ts");
  const { TutorialUi: config } = load("src/constants/screenTutorial.ts");
  const render = (target) => ui.render(() => useTutorialTarget(target, footer));
  return { ui, targets, config, render, calendarViewportRef, clipboardSuggestionRef };
}

test("home spotlights measure the two footer groups separately and include a pinned clipboard offer", (t) => {
  const { ui, targets, config, render, clipboardSuggestionRef } = measurementHarness(t, 78);
  const add = { x: 250, y: 766, width: 116, height: 44 };
  const nav = { x: 24, y: 766, width: 152, height: 44 };
  targets.append.ref.current = { getBoundingClientRect: () => add };
  targets.tabs.ref.current = { getBoundingClientRect: () => nav };
  const start = render("append");
  start.root.current = { getBoundingClientRect: () => frame };
  start.onLayout({ nativeEvent: { layout: frame } });
  const hole = (target) => {
    render(target);
    t.mock.timers.tick(config.measureIntervalMs);
    return render(target).layout.hole;
  };
  const padding = config.highlightPadding;
  assert.equal(hole("append").x, add.x - padding);
  assert.equal(hole("tabs").width, nav.width + padding * 2);
  clipboardSuggestionRef.current = {
    getBoundingClientRect: () => ({ x: 16, y: 690, width: 358, height: 64 }),
  };
  const both = hole("append");
  assert.equal(both.y, 690 - padding);
  assert.equal(both.x, 16 - padding);
  assert.equal(both.y + both.height, add.y + add.height);
  ui.unmount();
});

test("Duo guides use the opposite panel and clip the month to its scrolling viewport", (t) => {
  let fold = { x: 386, y: 0, width: 22, height: 652 };
  const safe = { top: 0, right: 48, bottom: 20, left: 12 };
  const guide = measurementHarness(t, 64, safe, () => fold);
  const frame = { x: 0, y: 0, width: 814, height: 652 };
  const month = guide.render("calendar");
  month.root.current = { getBoundingClientRect: () => frame };
  month.onLayout({ nativeEvent: { layout: frame } });
  const visible = { x: 12, y: 66, width: 374, height: 222 };
  guide.calendarViewportRef.current = { getBoundingClientRect: () => visible };
  guide.targets.calendar.ref.current = {
    getBoundingClientRect: () => ({ ...visible, y: -20, height: 410 }),
  };
  const layout = (target) => {
    guide.render(target);
    t.mock.timers.tick(guide.config.measureIntervalMs);
    return guide.render(target).layout;
  };
  const calendar = layout("calendar");
  assert.ok(calendar.area.left >= fold.x + fold.width);
  assert.equal(calendar.hole.y, visible.y - guide.config.highlightPadding);
  assert.equal(calendar.hole.height, visible.height + guide.config.highlightPadding * 2);
  guide.targets.append.ref.current = {
    getBoundingClientRect: () => ({ x: 410, y: 120, width: 350, height: 60 }),
  };
  const append = layout("append");
  assert.ok(frame.width - append.area.right <= fold.x);
  assert.ok(append.hole.x >= frame.width - append.area.right);
  fold = { x: 0, y: 300, width: 814, height: 20 };
  const tabletop = layout("calendar");
  assert.ok(tabletop.area.top >= fold.y + fold.height);
  guide.targets.tabs.ref.current = {
    getBoundingClientRect: () => ({ x: 36, y: 588, width: 152, height: 44 }),
  };
  const tabs = layout("tabs");
  assert.ok(tabs.area.top + tabs.area.height <= fold.y);
  assert.ok(tabs.hole.x >= safe.left && tabs.hole.x + tabs.hole.width <= frame.width - safe.right);
  fold = null;
  const flat = layout("tabs");
  assert.ok(flat.area.height > tabs.area.height);
  guide.ui.unmount();
});

test("moving sheets measure relative to the current overlay on opening, resizing and changing steps", (t) => {
  const { ui, targets, config, render } = measurementHarness(t, 0, { ...insets, top: 0 });
  let sheet = { x: 40, y: 450, width: 350, height: 520 };
  const first = render("assets");
  first.root.current = { getBoundingClientRect: () => sheet };
  targets.assets.ref.current = {
    getBoundingClientRect: () => ({ x: sheet.x + 16, y: sheet.y + 14, width: 310, height: 115 }),
  };
  const resize = () => first.onLayout({ nativeEvent: { layout: { ...sheet, x: 0, y: 0 } } });
  resize();
  assert.equal(render("assets").layout, null);
  sheet = { ...sheet, x: 20, y: 250 };
  t.mock.timers.tick(config.measureIntervalMs);
  const { hole, area } = render("assets").layout;
  assert.equal(hole.x, 16 - config.highlightPadding);
  assert.equal(hole.y, 14 - config.highlightPadding);
  assert.ok(area.top + area.height <= sheet.height - insets.bottom);
  sheet = { ...sheet, height: 700 };
  resize();
  assert.equal(render("assets").layout.hole.y, hole.y);
  sheet = { ...sheet, y: 75 };
  t.mock.timers.tick(config.measureIntervalMs);
  const expanded = render("assets").layout;
  assert.equal(expanded.hole.y, hole.y);
  assert.ok(expanded.area.height > area.height);
  sheet = { ...sheet, x: 10, y: 120 };
  targets.save.ref.current = {
    getBoundingClientRect: () => ({ x: sheet.x + 290, y: sheet.y + 10, width: 44, height: 44 }),
  };
  render("save");
  t.mock.timers.tick(config.measureIntervalMs);
  assert.equal(render("save").layout.hole.y, 10 - config.highlightPadding);
  ui.unmount();
});

test("measurements wait for movement and stop polling on step changes or unmount", (t) => {
  const footer = 83;
  const { ui, targets, config, render } = measurementHarness(t, footer);
  let y = 50;
  targets.calendar.ref.current = {
    getBoundingClientRect: () => ({ x: 10, y, width: 300, height: 300 }),
  };
  const first = render("calendar");
  first.root.current = { getBoundingClientRect: () => frame };
  first.onLayout({ nativeEvent: { layout: frame } });
  assert.equal(render("calendar").layout, null);
  y = 95;
  t.mock.timers.tick(config.measureIntervalMs);
  assert.equal(render("calendar").layout, null);
  t.mock.timers.tick(config.measureIntervalMs);
  assert.equal(render("calendar").layout.hole.y, y - config.highlightPadding);
  let appendPolls = 0;
  targets.append.ref.current = {
    getBoundingClientRect: () => {
      appendPolls++;
      return { x: 0, y: frame.height, width: 300, height: 40 };
    },
  };
  assert.equal(render("append").layout, null);
  targets.tabs.ref.current = {
    getBoundingClientRect: () => ({ x: 24, y: frame.height - footer, width: 152, height: 44 }),
  };
  render("tabs");
  t.mock.timers.tick(config.measureTimeoutMs);
  const tabs = render("tabs").layout;
  assert.equal(appendPolls, 1);
  assert.equal(render("tabs").layout.hole.y, frame.height - footer - config.highlightPadding);
  assert.ok(tabs.area.top + tabs.area.height < tabs.hole.y);
  render("search");
  t.mock.timers.tick(config.measureTimeoutMs);
  assert.equal(render("search").layout.hole, null);
  let polls = 0;
  targets.filter.ref.current = {
    getBoundingClientRect: () => {
      polls++;
    },
  };
  render("filter");
  ui.unmount();
  t.mock.timers.tick(config.measureTimeoutMs);
  assert.equal(polls, 1);
});
