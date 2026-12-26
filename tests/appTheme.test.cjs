const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const { nodes, renderTree } = require("./settingsViews.cjs");

function environment({ system = "light", storage = new Map(), overrides = {}, platform } = {}) {
  let forced = "auto";
  const appearanceListeners = new Set();
  const h = hooks();
  h.react.useSyncExternalStore = (subscribe, getSnapshot) => {
    const [snapshot, update] = h.react.useState(getSnapshot);
    h.react.useEffect(() => {
      const refresh = () => update(getSnapshot());
      const unsubscribe = subscribe(refresh);
      refresh();
      return unsubscribe;
    }, [subscribe, getSnapshot]);
    return snapshot;
  };
  const currentScheme = () => (forced === "auto" ? system : forced);
  const emit = () => {
    for (const listener of appearanceListeners) listener({ colorScheme: currentScheme() });
  };
  const load = modules(
    {
      "src/lib/appTheme.ts": undefined,
      "src/hooks/useAppTheme.ts": undefined,
      "src/lib/appStorage.ts": {
        appStorage: {
          getItem: (key) => storage.get(key) ?? null,
          setItem: (key, value) => storage.set(key, value),
        },
      },
      react: { ...require("react"), ...h.react },
      "react/jsx-runtime": {
        jsx: (type, props) => ({ type, props }),
        jsxs: (type, props) => ({ type, props }),
      },
      "react-native": {
        Appearance: {
          getColorScheme: currentScheme,
          setColorScheme: (value) => {
            forced = value;
            emit();
          },
          addChangeListener: (listener) => {
            appearanceListeners.add(listener);
            return { remove: () => appearanceListeners.delete(listener) };
          },
        },
        StyleSheet: { create: (styles) => styles },
        View: "View",
      },
      ...overrides,
    },
    {},
    platform,
  );
  return {
    load,
    h,
    storage,
    theme: load("src/lib/appTheme.ts"),
    nativeListeners: appearanceListeners,
    get forced() {
      return forced;
    },
    changeSystem(next) {
      system = next;
      emit();
    },
  };
}

test("system mode is the default, invalid saved values fall back, and explicit choices survive restart", () => {
  const e = environment({ system: "dark" });
  const { storageKey } = e.load("src/constants/theme.ts").ThemeSettings;
  assert.equal(e.theme.getThemeMode(), "system");
  assert.equal(e.theme.getAppColorScheme(), "dark");
  e.theme.setThemeMode("light");
  assert.equal(e.storage.get(storageKey), "light");
  assert.equal(e.forced, "light");
  const restarted = environment({ storage: e.storage, system: "dark" });
  assert.equal(restarted.theme.getThemeMode(), "light");
  const stop = restarted.theme.observeSystemTheme();
  assert.equal(restarted.forced, "light");
  stop();
  e.storage.set(storageKey, "invalid");
  assert.equal(environment({ storage: e.storage }).theme.getThemeMode(), "system");
});

test("an explicit preview reuses its own palette without changing the app's theme or cache", () => {
  const { load, theme, storage } = environment();
  const { getAppColors } = load("src/constants/colors.ts");
  const values = theme.createThemeValue((scheme) => ({ colors: getAppColors(scheme) }));
  const light = values();
  const dark = values("dark");
  assert.notEqual(light.colors, dark.colors);
  assert.equal(values("dark"), dark);
  assert.equal(values(), light);
  assert.equal(getAppColors(), light.colors);
  assert.equal(storage.size, 0);
  theme.setThemeMode("dark");
  assert.equal(values(), dark);
  assert.equal(values("light"), light);
  assert.equal(getAppColors(), dark.colors);
});

test("system changes apply only in system mode and returning to system uses the latest appearance", () => {
  const e = environment();
  const stop = e.theme.observeSystemTheme();
  e.changeSystem("dark");
  assert.equal(e.theme.getAppColorScheme(), "dark");
  e.theme.setThemeMode("light");
  e.changeSystem("dark");
  assert.equal(e.theme.getAppColorScheme(), "light");
  e.theme.setThemeMode("system");
  assert.equal(e.forced, "auto");
  assert.equal(e.theme.getAppColorScheme(), "dark");
  stop();
  assert.equal(e.nativeListeners.size, 0);
});

test("theme subscriptions update selections even when the resolved palette stays the same and release listeners", () => {
  const e = environment();
  let changes = 0;
  const unsubscribe = e.theme.subscribeAppTheme(() => {
    changes++;
  });
  const before = e.theme.getThemeSnapshot();
  e.theme.setThemeMode("light");
  assert.notEqual(e.theme.getThemeSnapshot(), before);
  assert.equal(e.theme.getAppColorScheme(), "light");
  assert.equal(changes, 1);
  unsubscribe();
  e.theme.setThemeMode("dark");
  assert.equal(changes, 1);
});

test("shared and derived styles use the current palette and reuse their identity when switching back", () => {
  const e = environment();
  const colors = e.load("src/constants/colors.ts");
  const styles = e.load("src/constants/uiStyles.ts");
  const light = styles.getGroupedSectionStyle();
  assert.equal(light.backgroundColor, colors.getAppColors().screenBackground);
  assert.equal(light.borderColor, colors.getAppColors().border);
  const lightChart = colors.getAppChartColors();
  const lightExpense = colors.getAppColors().expense;
  e.theme.setThemeMode("dark");
  const dark = styles.getGroupedSectionStyle();
  assert.notStrictEqual(light, dark);
  assert.equal(dark.backgroundColor, colors.getAppColors().screenBackground);
  assert.equal(dark.borderColor, colors.getAppColors().border);
  assert.notDeepEqual(colors.getAppChartColors(), lightChart);
  assert.notEqual(colors.getAppColors().expense, lightExpense);
  assert.strictEqual(styles.getGroupedSectionStyle(), dark);
  e.theme.setThemeMode("light");
  assert.strictEqual(styles.getGroupedSectionStyle(), light);
});

test("a mounted theme consumer updates colors while retaining its input state", () => {
  const e = environment();
  const { useAppTheme } = e.load("src/hooks/useAppTheme.ts");
  const styles = e.load("src/constants/uiStyles.ts");
  let setDraft;
  function Form() {
    const scheme = useAppTheme();
    const [draft, updateDraft] = e.h.react.useState("");
    setDraft = updateDraft;
    return { scheme, draft, style: styles.getFormInputTextStyle() };
  }
  e.h.render(Form);
  setDraft("입력 중인 내역");
  const light = e.h.render(Form);
  e.theme.setThemeMode("dark");
  const dark = e.h.render(Form);
  assert.equal(dark.draft, "입력 중인 내역");
  assert.equal(dark.scheme, "dark");
  assert.notEqual(light.style.color, dark.style.color);
  e.h.unmount();
});

test("iOS settings expose all three modes and update the native host without remounting", () => {
  const modifier = (value) => ({ value });
  const e = environment({
    platform: "ios",
    overrides: {
      "react/jsx-runtime": require("react/jsx-runtime"),
      "@expo/ui/swift-ui": Object.fromEntries(
        ["Host", "List", "Picker", "Toggle", "RNHostView", "Divider", "Text", "VStack"].map(
          (name) => [name, name],
        ),
      ),
      "@expo/ui/swift-ui/modifiers": new Proxy({}, { get: () => modifier }),
      "src/components/appSettings/CalendarHeatmapSetting.tsx": {
        CalendarHeatmapSetting: "Heatmap",
      },
      "src/contexts/ExpenseTextColorContext.tsx": {
        useExpenseTextColor: () => ({ mode: "default-text", updateMode: () => {} }),
      },
    },
  });
  const { AppSettingsScreen } = e.load("src/screens/AppSettingsScreen.tsx");
  const props = {
    userId: "owner",
    calendarSummaryMode: "selected-month",
    calendarHeatmapMode: "highlight",
  };
  const render = () => e.h.render(() => renderTree(AppSettingsScreen(props)));
  const findSelector = (tree) =>
    nodes(tree).find((node) => node.type === "Picker" && node.props.label === "화면 모드");
  let tree = render();
  const selector = findSelector(tree);
  assert.deepEqual(
    Array.from(selector.props.children, (node) => node.props.children),
    ["시스템 설정 따르기", "라이트", "다크"],
  );
  selector.props.onSelectionChange("dark");
  tree = render();
  assert.equal(tree.props.colorScheme, "dark");
  assert.equal(findSelector(tree).props.selection, "dark");
  findSelector(tree).props.onSelectionChange("system");
  tree = render();
  assert.equal(tree.props.colorScheme, "light");
  assert.equal(findSelector(tree).props.selection, "system");
  e.h.unmount();
});

function luminance(hex) {
  const rgb = hex
    .slice(1)
    .match(/../g)
    .map((value) => Number.parseInt(value, 16) / 255);
  const linear = rgb.map((value) =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4,
  );
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

function contrast(a, b) {
  const first = luminance(a);
  const second = luminance(b);
  return (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
}

test("weekend dates, large expenses and annual dates have readable contrast in both themes", () => {
  const { load } = environment();
  const { getAppColors } = load("src/constants/colors.ts");
  const { getCalendarDayUi } = load("src/constants/calendarDay.ts");
  for (const mode of ["light", "dark"]) {
    const colors = getAppColors(mode);
    const weekend = getCalendarDayUi(mode).weekendTextColor;
    assert.notEqual(weekend, colors.text);
    assert.ok(contrast(weekend, colors.screenBackground) >= 4.5);
    const fill = colors.calendarExpenseHighlight;
    assert.ok(contrast(fill, colors.onCalendarExpenseHighlight) >= 4.5);
    for (const surface of [colors.screenBackground, colors.surfaceMuted, colors.surfaceStrong]) {
      assert.ok(contrast(fill, surface) >= 4.5);
      assert.ok(contrast(colors.expense, surface) >= 3);
    }
  }
});

test("the five expense fills change brightness without changing label or today colors", () => {
  const { load } = environment();
  const { CalendarHeatmapPalette } = load("src/constants/calendarHeatmapPalette.ts");
  const { getAppColors } = load("src/constants/colors.ts");
  for (const scheme of ["light", "dark"]) {
    const palette = CalendarHeatmapPalette[scheme];
    assert.equal(palette.levels.length, 5);
    const { primary, screenBackground, text } = getAppColors(scheme);
    assert.ok(contrast(primary, screenBackground) >= 3);
    let previous = screenBackground;
    for (const tone of palette.levels) {
      const fill = tone.cell.backgroundColor;
      const change = luminance(fill) - luminance(previous);
      assert.ok(scheme === "dark" ? change > 0 : change < 0);
      assert.equal(tone.text.color, text);
      assert.equal(tone.weekend.color, palette.levels[0].weekend.color);
      assert.equal(tone.income.color, palette.levels[0].income.color);
      assert.equal(tone.todayBadge.backgroundColor, palette.todayBadge.backgroundColor);
      assert.equal(tone.todayText.color, palette.todayText.color);
      for (const label of [tone.text, tone.weekend, tone.income]) {
        assert.ok(contrast(fill, label.color) >= 4.5);
      }
      const adjacentLine = tone.needsSelectionInset ? screenBackground : primary;
      assert.ok(contrast(fill, adjacentLine) >= 3);
      assert.ok(contrast(fill, tone.todayBadge.backgroundColor) >= 3);
      assert.ok(contrast(tone.todayBadge.backgroundColor, tone.todayText.color) >= 4.5);
      previous = fill;
    }
  }
});

test("dark surfaces and filled buttons keep readable foreground contrast", () => {
  const e = environment();
  const { DarkColors: colors } = e.load("src/constants/colorPalettes.ts");
  for (const background of [colors.screenBackground, colors.surface, colors.surfaceStrong]) {
    for (const foreground of [colors.text, colors.mutedText, colors.mutedStrongText]) {
      assert.ok((luminance(foreground) + 0.05) / (luminance(background) + 0.05) >= 4.5);
    }
  }
  assert.ok((luminance(colors.primary) + 0.05) / (luminance(colors.onPrimary) + 0.05) >= 4.5);
});

test("guest expense text follows appearance without a signed-in provider", () => {
  const e = environment({
    overrides: {
      react: {
        createContext: (value) => ({ value }),
        useContext: (context) => context.value,
        useSyncExternalStore: (_, getSnapshot) => getSnapshot(),
      },
    },
  });
  const { useExpenseTextColor } = e.load("src/contexts/ExpenseTextColorContext.tsx");
  const colors = e.load("src/constants/colors.ts");
  const light = useExpenseTextColor();
  e.theme.setThemeMode("dark");
  const dark = useExpenseTextColor();
  assert.equal(dark.textStyle.color, colors.getAppColors().text);
  assert.notEqual(light.textStyle.color, dark.textStyle.color);
});

test("navigation uses the same surfaces and foregrounds as the screen palette", () => {
  const e = environment({
    overrides: {
      "@react-navigation/native": {
        DefaultTheme: { dark: false, colors: {}, fonts: {} },
        DarkTheme: { dark: true, colors: {}, fonts: {} },
      },
    },
  });
  const { getAppNavigationTheme } = e.load("src/lib/navigationTheme.ts");
  const { getAppColors } = e.load("src/constants/colors.ts");
  const light = getAppNavigationTheme();
  e.theme.setThemeMode("dark");
  const dark = getAppNavigationTheme();
  assert.equal(dark.dark, true);
  assert.equal(dark.colors.background, getAppColors().screenBackground);
  assert.equal(dark.colors.card, getAppColors().surface);
  assert.equal(dark.colors.text, getAppColors().text);
  e.theme.setThemeMode("light");
  assert.strictEqual(getAppNavigationTheme(), light);
});
