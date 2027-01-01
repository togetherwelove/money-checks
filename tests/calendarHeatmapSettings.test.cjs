const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const { loadSettings, native, nodes, renderTree } = require("./settingsViews.cjs");

function preference(saved = new Map()) {
  const state = hooks();
  const load = modules({
    react: state.react,
    "src/lib/appStorage.ts": {
      appStorage: {
        getItem: (key) => saved.get(key) ?? null,
        setItem: (key, value) => saved.set(key, value),
      },
    },
  });
  const { useCalendarHeatmapSetting } = load("src/hooks/useCalendarHeatmapSetting.ts");
  return {
    ...state,
    read: (isPlusActive = false) => state.render(() => useCalendarHeatmapSetting(isPlusActive)),
  };
}

test("highlight defaults on, keeps off and maps retired styles without rewriting storage", () => {
  const enabled = "money-checks.settings.calendar-heatmap-enabled";
  const key = "money-checks.settings.calendar-heatmap-mode";
  const saved = new Map();
  assert.equal(preference(saved).read().mode, "highlight");
  assert.equal(saved.size, 0);
  saved.set(enabled, "true");
  assert.equal(preference(saved).read().mode, "highlight");
  saved.set(enabled, "false");
  assert.equal(preference(saved).read().mode, "off");
  for (const retired of ["dots", "chart", "circle", "bar"]) {
    saved.set(key, retired);
    assert.equal(preference(saved).read().mode, "highlight");
    assert.equal(saved.get(key), retired);
  }
  saved.set(key, "unsupported");
  const settings = preference(saved);
  assert.equal(settings.read().mode, "off");
  assert.equal(saved.get(key), "unsupported");
  for (const mode of ["highlight", "background", "off"]) {
    settings.read(true).updateMode(mode);
    assert.equal(settings.read(true).mode, mode);
    assert.equal(saved.get(key), mode);
    assert.equal(preference(saved).read(true).mode, mode);
  }
  settings.unmount();
});

test("free access cannot save background and a lapse preserves the previous Plus choice", () => {
  const key = "money-checks.settings.calendar-heatmap-mode";
  const saved = new Map([[key, "off"]]);
  const settings = preference(saved);
  settings.read(false).updateMode("background");
  assert.equal(settings.read(false).mode, "off");
  assert.equal(saved.get(key), "off");
  settings.read(true).updateMode("background");
  assert.equal(settings.read(true).mode, "background");
  assert.equal(settings.read(false).mode, "highlight");
  assert.equal(preference(saved).read(false).mode, "highlight");
  assert.equal(saved.get(key), "background");
  assert.equal(settings.read(true).mode, "background");
  settings.read(false).updateMode("off");
  assert.equal(settings.read(true).mode, "off");
  assert.equal(saved.get(key), "off");
  settings.unmount();
});

function sheet(mode, appScheme = "light", expenseMode = "default-text") {
  const state = hooks();
  const load = loadSettings({
    react: {
      ...require("react"),
      ...state.react,
      useLayoutEffect: state.react.useEffect,
      memo: (component) => component,
    },
    "react-native": {
      ...native,
      ScrollView: "Scroll",
      useWindowDimensions: () => ({ fontScale: 1 }),
      Appearance: { getColorScheme: () => appScheme },
    },
    "src/lib/appTheme.ts": undefined,
    "src/lib/appStorage.ts": { appStorage: { getItem: () => null } },
    "src/hooks/useAppTheme.ts": { useAppTheme: () => appScheme },
    "src/components/IconActionButton.tsx": { IconActionButton: "Action" },
    "src/components/monthCalendarPager/calendarLayout.ts": undefined,
    "src/contexts/ExpenseTextColorContext.tsx": {
      useExpenseTextColor: () => ({ mode: expenseMode }),
    },
  });
  const { CalendarHeatmapScreen } = load("src/screens/CalendarHeatmapScreen.tsx");
  const calls = [];
  let header;
  const props = {
    mode,
    isPlusActive: false,
    navigation: {
      isFocused: () => true,
      setOptions: (value) => {
        header = value;
      },
      goBack: () => calls.push("back"),
    },
    onChange: (value) => calls.push(value),
  };
  const render = () => {
    const all = state.render(() => nodes(renderTree(CalendarHeatmapScreen(props))));
    return {
      root: all[0],
      tabs: all.filter((n) => n.props.accessibilityRole === "tab").map((n) => n.props),
      rows: all.filter((n) => n.props.accessibilityRole === "radio").map((n) => n.props),
      preview: all.find((n) => n.props.accessibilityLiveRegion === "polite"),
      confirm: header?.headerRight().props,
      iosConfirm: header?.unstable_headerRightItems()[0],
    };
  };
  return { ...state, calls, render, props, load };
}

test("the week previews high expenses, five background levels or off, with a single explicit save", () => {
  const { render, calls, unmount } = sheet("off");
  const labels = ["큰 지출 강조", "배경형", "끄기"];
  const initial = render();
  assert.equal(initial.root.type, "Scroll");
  const viewport = Object.assign({}, ...[initial.root.props.style].flat());
  assert.equal(viewport.flex ?? 0, 0);
  assert.equal(viewport.flexGrow, 0);
  assert.equal(viewport.flexShrink, 1);
  assert.ok(initial.root.props.nestedScrollEnabled);
  assert.deepEqual(
    initial.rows.map((r) => r.accessibilityLabel),
    labels,
  );
  assert.ok(initial.confirm.disabled);
  initial.confirm.onPress();
  const signatures = new Set();
  for (const row of initial.rows) {
    row.onPress();
    const { rows, preview, confirm } = render();
    const selected = rows.filter((r) => r.accessibilityState.checked);
    assert.equal(selected.length, 1);
    assert.equal(selected[0].accessibilityLabel, row.accessibilityLabel);
    assert.equal(preview.props.accessibilityLabel, "미리보기, " + row.accessibilityLabel);
    assert.equal(preview.props.pointerEvents, "none");
    const week = nodes(preview);
    assert.equal(week.filter((n) => n.type === "Pressable").length, 7);
    assert.equal(week.filter((n) => n.type === "Text" && /^-/.test(n.props.children)).length, 5);
    const highlights = week.filter(
      (n) => n.type === "Text" && Object.assign({}, ...[n.props.style].flat()).backgroundColor,
    );
    assert.deepEqual(
      highlights.map((n) => n.props.children),
      row.accessibilityLabel === "큰 지출 강조" ? ["-27,000", "-12,400", "-73,200"] : [],
    );
    const fills = week
      .filter((n) => n.type === "Pressable")
      .map((n) => Object.assign({}, ...n.props.style).backgroundColor)
      .filter(Boolean);
    assert.equal(fills.length, row.accessibilityLabel === "배경형" ? 5 : 0);
    assert.equal(new Set(fills).size, fills.length);
    signatures.add(JSON.stringify(week.map((n) => n.props.style)));
    assert.equal(
      confirm.disabled,
      row.accessibilityState.checked || row.accessibilityLabel === "배경형",
    );
  }
  assert.equal(signatures.size, labels.length);
  assert.deepEqual(calls, []);
  initial.rows.find((row) => row.accessibilityLabel === "큰 지출 강조").onPress();
  const { iosConfirm, confirm } = render();
  assert.equal(iosConfirm.disabled, false);
  iosConfirm.onPress();
  confirm.onPress();
  assert.deepEqual(calls, ["highlight", "back"]);
  unmount();
});

for (const [appScheme, previewScheme, expenseMode] of [
  ["light", "dark", "default-text"],
  ["dark", "light", "expense"],
]) {
  test(`${previewScheme} preview matches the same calendar in ${previewScheme} mode without changing app settings`, () => {
    const picker = sheet("highlight", appScheme, expenseMode);
    const reference = sheet("highlight", previewScheme, expenseMode);
    const { getAppColors } = picker.load("src/constants/colors.ts");
    const { getThemeMode } = picker.load("src/lib/appTheme.ts");
    const colors = reference.load("src/constants/colors.ts").getAppColors();
    const original = getAppColors();
    const start = picker.render();
    const styles = (view) => JSON.stringify(nodes(view.preview).map((n) => n.props.style));
    assert.deepEqual(
      start.tabs.map((tab) => tab.accessibilityLabel),
      ["라이트 미리보기", "다크 미리보기"],
    );
    assert.deepEqual(
      start.tabs.map((tab) => tab["aria-selected"]),
      [appScheme === "light", appScheme === "dark"],
    );
    assert.equal(start.preview.props.style.backgroundColor, original.screenBackground);
    const switchTab = (view) => view.tabs.find((tab) => !tab["aria-selected"]).onPress();
    switchTab(start);
    const switched = picker.render();
    assert.ok(switched.confirm.disabled && switched.iosConfirm.disabled);
    assert.notEqual(styles(switched), styles(start));
    assert.equal(switched.preview.props.style.backgroundColor, colors.screenBackground);
    const colorOf = (label) => {
      const text = nodes(switched.preview).find(
        (n) => n.type === "Text" && n.props.children === label,
      );
      return Object.assign({}, ...[text.props.style].flat()).color;
    };
    assert.equal(colorOf("월"), colors.text);
    assert.equal(
      colorOf("일"),
      previewScheme === "dark" ? colors.mutedStrongText : colors.mutedText,
    );
    assert.equal(colorOf("토"), colorOf("일"));
    assert.equal(colorOf("9"), colors.text);
    assert.equal(colorOf("+8,000"), colors.income);
    assert.equal(colorOf("-12,400"), colors.onCalendarExpenseHighlight);
    assert.equal(colorOf("-6,500"), expenseMode === "expense" ? colors.expense : colors.text);
    for (const [index, row] of switched.rows.entries()) {
      row.onPress();
      reference.render().rows[index].onPress();
      const current = picker.render();
      const expected = reference.render();
      assert.equal(styles(current), styles(expected));
      assert.equal(current.confirm.disabled, row.accessibilityLabel !== "끄기");
      assert.deepEqual(
        current.tabs.map((tab) => tab["aria-selected"]),
        expected.tabs.map((tab) => tab["aria-selected"]),
      );
      assert.equal(getAppColors(), original);
      assert.equal(getThemeMode(), "system");
    }
    assert.deepEqual(picker.calls, []);
    switchTab(picker.render());
    const restored = picker.render();
    assert.equal(restored.preview.props.style.backgroundColor, original.screenBackground);
    assert.ok(restored.rows.at(-1).accessibilityState.checked);
    switchTab(restored);
    picker.render().confirm.onPress();
    assert.deepEqual(picker.calls, ["off", "back"]);
    picker.unmount();
    reference.unmount();
    const reopened = sheet("off", appScheme, expenseMode);
    assert.equal(reopened.render().preview.props.style.backgroundColor, original.screenBackground);
    reopened.unmount();
  });
}

test("free accounts can preview all five background levels in both themes without applying", () => {
  for (const scheme of ["light", "dark"]) {
    const picker = sheet("off", scheme);
    const row = picker.render().rows.find((item) => item.accessibilityLabel === "배경형");
    assert.equal(row.disabled, false);
    assert.match(row.accessibilityValue.text, /plus/);
    assert.ok(nodes(row.children).some((node) => node.props.children === "plus"));
    row.onPress();
    const { CalendarHeatmapPalette } = picker.load("src/constants/calendarHeatmapPalette.ts");
    const { root, preview, confirm, iosConfirm } = picker.render();
    assert.ok(nodes(root).some((node) => node.props.children === row.accessibilityValue.text));
    assert.ok(confirm.disabled && iosConfirm.disabled);
    confirm.onPress();
    iosConfirm.onPress();
    assert.deepEqual(picker.calls, []);
    const week = nodes(preview);
    const fills = week
      .filter((n) => n.type === "Pressable")
      .map((n) => Object.assign({}, ...n.props.style).backgroundColor);
    assert.deepEqual(fills, [
      undefined,
      ...CalendarHeatmapPalette[scheme].levels.map((tone) => tone.cell.backgroundColor),
      undefined,
    ]);
    const { text } = picker.load("src/constants/colors.ts").getAppColors(scheme);
    const amountLabels = week.filter((n) => n.type === "Text" && /^[+-]/.test(n.props.children));
    for (const label of amountLabels) {
      assert.equal(Object.assign({}, ...label.props.style).color, text);
    }
    const amounts = amountLabels.map((n) => n.props.children);
    assert.deepEqual(amounts, ["-2,000", "-5,000", "-10,000", "-20,000", "-50,000"]);
    picker.unmount();
  }
});

test("Plus can confirm background once and preserve the current app theme", () => {
  const settings = preference();
  const picker = sheet(settings.read(true).mode, "dark");
  picker.props.isPlusActive = true;
  picker.props.onChange = settings.read(true).updateMode;
  picker
    .render()
    .rows.find((row) => row.accessibilityLabel === "배경형")
    .onPress();
  assert.equal(settings.read(true).mode, "highlight");
  const { confirm, iosConfirm } = picker.render();
  confirm.onPress();
  iosConfirm.onPress();
  assert.deepEqual(picker.calls, ["back"]);
  assert.equal(settings.read(true).mode, "background");
  picker.unmount();
  const reopened = sheet(settings.read(true).mode, "dark");
  reopened.props.isPlusActive = true;
  const { rows, preview } = reopened.render();
  assert.equal(rows.find((row) => row.accessibilityState.checked).accessibilityLabel, "배경형");
  assert.equal(
    preview.props.style.backgroundColor,
    reopened.load("src/constants/colors.ts").getAppColors("dark").screenBackground,
  );
  reopened.unmount();
  settings.unmount();
});

test("an open sheet follows entitlement changes and cancels stale confirmation handlers", () => {
  const picker = sheet("highlight");
  picker.render();
  picker.props.mode = "background";
  picker.props.isPlusActive = true;
  const loaded = picker.render();
  assert.ok(loaded.confirm.disabled);
  assert.equal(
    loaded.rows.find((row) => row.accessibilityState.checked).accessibilityLabel,
    "배경형",
  );
  picker.props.mode = "highlight";
  picker
    .render()
    .rows.find((row) => row.accessibilityLabel === "배경형")
    .onPress();
  const active = picker.render();
  assert.equal(active.confirm.disabled, false);
  picker.props.isPlusActive = false;
  const expired = picker.render();
  assert.ok(expired.confirm.disabled && expired.iosConfirm.disabled);
  active.confirm.onPress();
  active.iosConfirm.onPress();
  assert.deepEqual(picker.calls, []);
  picker.props.isPlusActive = true;
  picker.render().iosConfirm.onPress();
  assert.deepEqual(picker.calls, ["background", "back"]);
  picker.unmount();
});

test("confirming off saves it once and reopening starts with that choice", () => {
  const settings = preference();
  const picker = sheet(settings.read().mode);
  picker.props.onChange = settings.read().updateMode;
  picker.render().rows.at(-1).onPress();
  const earlier = picker.render().confirm;
  picker.render().rows[0].onPress();
  picker.render().rows.at(-1).onPress();
  const latest = picker.render().confirm;
  earlier.onPress();
  assert.equal(settings.read().mode, "highlight");
  latest.onPress();
  assert.deepEqual(picker.calls, ["back"]);
  picker.unmount();
  const reopened = sheet(settings.read().mode);
  const { rows, confirm } = reopened.render();
  assert.ok(rows.at(-1).accessibilityState.checked);
  assert.ok(confirm.disabled);
  reopened.unmount();
  settings.unmount();
});

test("a dismissed preview or inactive screen cannot commit a draft", () => {
  for (const reason of ["dismiss", "unfocused"]) {
    const { render, calls, unmount, props } = sheet("highlight");
    const current = render();
    assert.equal(
      current.rows.find((row) => row.accessibilityState.checked).accessibilityLabel,
      "큰 지출 강조",
    );
    current.rows.at(-1).onPress();
    const { confirm } = render();
    assert.ok(!confirm.disabled);
    if (reason === "dismiss") unmount();
    if (reason === "unfocused") props.navigation.isFocused = () => false;
    confirm.onPress();
    assert.deepEqual(calls, []);
    if (reason !== "dismiss") unmount();
  }
});
