const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, currencyMock } = require("./annualReportHelpers.cjs");
const { loadSettings, renderTree, nodes, native } = require("./settingsViews.cjs");

function preferences() {
  const h = hooks();
  const calls = [];
  const load = loadSettings({
    react: { ...require("react"), ...h.react },
    "react-native": {
      ...native,
      Keyboard: { dismiss() {} },
      Alert: { alert: (message) => calls.push(message) },
    },
    "src/components/AppMenu.tsx": { MenuView: "Menu" },
    "src/components/appSettings/CalendarSummaryBaseDayPickerModal.tsx": {
      CalendarSummaryBaseDayPickerModal: "DayDialog",
    },
    "src/contexts/ExpenseTextColorContext.tsx": {
      useExpenseTextColor: () => ({
        mode: "default-text",
        updateMode: (value) => calls.push(value),
      }),
    },
    "src/lib/currencyPreference.ts": currencyMock,
  });
  const render = (screen, props) => h.render(() => nodes(renderTree(screen(props))));
  return { h, calls, load, render };
}

test("Android settings open a full row selector, the day dialog and free expense highlights", () => {
  const { h, calls, load, render } = preferences();
  const { AppSettingsScreen } = load("src/screens/AppSettingsScreen.tsx");
  const { AppSettingsCopy } = load("src/constants/appSettings.ts");
  const { CalendarSummaryModes } = load("src/constants/calendarSummary.ts");
  const props = {
    userId: "owner",
    calendarSummaryMode: CalendarSummaryModes.selectedMonth,
    calendarSummaryBaseDay: null,
    calendarHeatmapMode: "highlight",
    onChangeCalendarSummaryBaseDay: (day) => calls.push(day),
    onOpenCalendarHeatmap: () => calls.push("heatmap"),
  };
  const read = () => render(AppSettingsScreen, props);
  const all = read();
  assert.equal(all.filter((n) => n.type === "Inset").length, 1);
  const menus = all.filter((n) => n.type === "Menu");
  assert.equal(menus.length, 2);
  const color = menus[1];
  const trigger = color.props.children.props;
  assert.equal(trigger.accessibilityLabel, AppSettingsCopy.expenseTextColorTitle);
  assert.ok(nodes(color).some((n) => n.props.children === AppSettingsCopy.expenseTextColorTitle));
  assert.equal(color.props.actions.find((item) => item.state === "on").id, "default-text");
  color.props.ref.current = { show: () => calls.push("open") };
  trigger.onAccessibilityAction({ nativeEvent: { actionName: "focus" } });
  assert.equal(calls.length, 0);
  trigger.onAccessibilityAction({ nativeEvent: { actionName: "activate" } });
  for (const event of ["unknown", "expense"]) color.props.onPressAction({ nativeEvent: { event } });
  const dayRow = all.find(
    (n) =>
      n.type === "Pressable" &&
      nodes(n).some((t) => t.props.children === AppSettingsCopy.summaryBaseDayTitle),
  );
  const dialog = () => read().find((n) => n.type === "DayDialog")?.props;
  dayRow.props.onPress();
  assert.equal(dialog().isOpen, true);
  dialog().onClose();
  assert.equal(dialog().isOpen, false);
  dayRow.props.onPress();
  dialog().onSelect(15);
  assert.equal(dialog().isOpen, false);
  const switches = all.filter((n) => n.type === "Switch");
  assert.equal(switches.length, 1);
  const frequent = () => read().find((n) => n.type === "Switch").props;
  const { appStorage } = load("src/lib/appStorage.ts");
  const { prefersFrequentCategories } = load("src/lib/categoryFrequency.ts");
  assert.equal(frequent().accessibilityLabel, AppSettingsCopy.frequentCategoriesTitle);
  assert.equal(frequent().value, false);
  frequent().onValueChange(true);
  assert.equal(frequent().value, true);
  assert.equal(prefersFrequentCategories(appStorage, props.userId), true);
  assert.equal(prefersFrequentCategories(appStorage, "other"), false);
  frequent().onValueChange(false);
  assert.equal(prefersFrequentCategories(appStorage, props.userId), false);
  const heatmap = () =>
    read().find((n) => n.props.accessibilityLabel === AppSettingsCopy.heatmapTitle).props;
  assert.equal(heatmap().accessibilityValue.text, "큰 지출 강조");
  heatmap().onPress();
  props.calendarHeatmapMode = "off";
  assert.equal(heatmap().accessibilityValue.text, "끄기");
  assert.deepEqual(calls, ["open", "expense", 15, "heatmap"]);
  appStorage.setItem = () => {
    throw new Error("Storage unavailable");
  };
  frequent().onValueChange(true);
  assert.equal(frequent().value, false);
  assert.equal(calls.at(-1), AppSettingsCopy.preferenceSaveError);
  h.unmount();
  const monthly = preferences();
  const screen = monthly.load("src/screens/AppSettingsScreen.tsx").AppSettingsScreen;
  const sections = monthly.render(screen, {
    ...props,
    calendarSummaryMode: CalendarSummaryModes.monthly,
  });
  assert.equal(
    sections.some((n) => n.type === "DayDialog"),
    false,
  );
  monthly.h.unmount();
});

test("notification thresholds keep the selected period, input, toggle and grouped event targets", () => {
  const { h, calls, load, render } = preferences();
  const { NotificationSettingsScreen } = load("src/screens/NotificationSettingsScreen.tsx");
  const { NotificationUiCopy } = load("src/notifications/config/notificationCopy.ts");
  const events = ["member", "activity"];
  const thresholdSettings = {
    selectedKey: "expenseAmountDay",
    enabled: true,
    amountValue: "10000",
    periodOptions: [
      { key: "expenseAmountDay", label: "Day" },
      { key: "expenseAmountWeek", label: "Week" },
    ],
  };
  const all = render(NotificationSettingsScreen, {
    showNotificationSettings: true,
    notificationPermissionState: "granted",
    notificationPermissionLabel: "Granted",
    notificationPreferenceGroups: [
      {
        id: "sharing",
        items: [
          { type: "group", eventTypes: events, enabled: true, label: "Group" },
          { type: "single", enabled: false, label: "Single" },
        ],
      },
      { id: "threshold", items: [], thresholdSettings },
    ],
    onToggleNotificationPreference: (types, enabled) => calls.push([types, enabled]),
    onChangeNotificationThreshold: (key, value) => calls.push([key, value]),
    onChangeNotificationThresholdPeriod: (period) => calls.push(period),
    onChangeNotificationThresholdEnabled: (enabled) => calls.push(enabled),
  });
  const byLabel = (label) => all.find((n) => n.props.accessibilityLabel === label).props;
  byLabel("Group").onValueChange(false);
  byLabel("Single").onValueChange(true);
  byLabel(NotificationUiCopy.thresholdToggleLabel).onValueChange(false);
  byLabel(NotificationUiCopy.thresholdAmountLabel).onChangeText("20,000");
  const menu = all.find((n) => n.type === "Menu");
  for (const event of ["unavailable", "expenseAmountWeek"])
    menu.props.onPressAction({ nativeEvent: { event } });
  assert.deepEqual(calls, [
    [events, false],
    ["single", true],
    false,
    ["expenseAmountDay", "20,000"],
    "week",
  ]);
  h.unmount();
});

test("tracking permission only exposes a relevant action in each state", () => {
  const load = loadSettings({ "src/components/ActionButton.tsx": { ActionButton: "Action" } });
  const { AdTrackingPermissionCard } = load(
    "src/components/accountScreen/AdTrackingPermissionCard.tsx",
  );
  const { AdTrackingPermissionCopy } = load("src/constants/ads.ts");
  const calls = [];
  for (const [permissionState, label] of Object.entries(AdTrackingPermissionCopy.status)) {
    const tree = nodes(
      renderTree(
        AdTrackingPermissionCard({
          permissionState,
          onRequestPermission: () => calls.push("request"),
          onOpenSettings: () => calls.push("settings"),
        }),
      ),
    );
    assert.ok(tree.some((n) => n.props.children === label));
    const action = tree.find((n) => n.type === "Action");
    if (permissionState === "denied" || permissionState === "not-determined")
      action.props.onPress();
    else assert.equal(action, undefined);
  }
  assert.deepEqual(calls.sort(), ["request", "settings"]);
});
