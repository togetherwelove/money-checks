const assert = require("node:assert/strict");
const test = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

function setup(os = "ios") {
  const h = hooks(),
    alerts = [];
  const jsx = (type, props) => ({ type, props });
  const load = modules({
    react: { ...h.react, useMemo: (factory) => factory() },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Platform: { OS: os },
      Alert: { alert: (...args) => alerts.push(args) },
      View: "View",
      Text: "Text",
      Pressable: "Pressable",
      ScrollView: "ScrollView",
      StyleSheet: { create: (value) => value },
    },
    "react-native-safe-area-context": {
      SafeAreaProvider: "SafeAreaProvider",
      SafeAreaView: "SafeAreaView",
    },
    "react-native-root-siblings": { RootSiblingParent: "ToastHost" },
    "@expo/vector-icons": { Feather: "Feather" },
    "src/components/ComposerBlockingModal.tsx": { ComposerBlockingModal: "Modal" },
    "src/components/ModalCloseButton.tsx": { ModalCloseButton: "Close" },
    "src/components/entryComposer/EntryComposerHeader.tsx": { EntryComposerHeader: "Header" },
    "src/components/EntryInlineDatePicker.tsx": { EntryInlineDatePicker: "DatePicker" },
    "src/components/allEntries/EntrySearchHeader.tsx": { EntrySearchHeader: "SearchHeader" },
    "src/components/ActionButton.tsx": { ActionButton: "ActionButton" },
    "src/components/IconActionButton.tsx": { IconActionButton: "IconActionButton" },
    "src/constants/subscription.ts": {
      SubscriptionTiers: { free: "free", plus: "plus" },
      SubscriptionConfig: { freeAccessibleLedgerBookLimit: 1, plusAccessibleLedgerBookLimit: 3 },
    },
  });
  return { h, load, alerts };
}

function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (!node?.props) return [];
  return [node, ...nodes(node.props.children), ...nodes(node.props.centerContent)];
}

test("subscription warning only runs the selected action and keeps cancellation safe", () => {
  const { load, alerts } = setup();
  const { showDeleteSubscriptionWarning } = load(
    "src/components/accountScreen/showDeleteSubscriptionWarning.ts",
  );
  const events = [];
  showDeleteSubscriptionWarning(
    () => events.push("manage"),
    () => events.push("continue"),
  );
  const [, message, buttons, options] = alerts[0];
  assert.ok(message.includes("자동으로 취소되지"));
  assert.equal(options.cancelable, true);
  assert.equal(buttons.find((button) => button.style === "cancel").onPress, undefined);
  assert.deepEqual(events, []);
  buttons.find((button) => button.text === "구독 관리").onPress();
  assert.deepEqual(events, ["manage"]);
  buttons.find((button) => button.style === "destructive").onPress();
  assert.deepEqual(events, ["manage", "continue"]);
  showDeleteSubscriptionWarning(
    () => {},
    () => {},
    false,
  );
  assert.doesNotMatch(alerts[1][0], /구독 중/);
  assert.match(alerts[1][1], /확인하지 못했어요/);
});

test("ordinary sheets allow the native dismissal gesture and synchronize the close handler", () => {
  const { load } = setup();
  const { NativeSelectionSheet } = load("src/components/NativeSelectionSheet.tsx");
  let closed = 0;
  const tree = NativeSelectionSheet({
    isOpen: true,
    onClose: () => closed++,
    title: "Title",
    children: "Content",
  });
  assert.equal(tree.type, "Modal");
  assert.equal(tree.props.presentationStyle, "formSheet");
  assert.equal(tree.props.allowSwipeDismissal, true);
  assert.notEqual(tree.props.transparent, true);
  assert.equal(nodes(tree).find((node) => node.type === "ToastHost").props.inactive, false);
  const hidden = NativeSelectionSheet({
    isOpen: false,
    onClose() {},
    title: "Title",
    children: "Content",
  });
  assert.equal(hidden.type, "Modal");
  assert.equal(hidden.props.visible, false);
  assert.equal(nodes(hidden).find((node) => node.type === "ToastHost").props.inactive, true);
  tree.props.onRequestClose();
  assert.equal(closed, 1);
  nodes(tree)
    .find((node) => node.type === "Header")
    .props.onClose();
  assert.equal(closed, 2);
});

test("iOS retains the modal through dismissal and forwards completion only from the native event", () => {
  const { h, load } = setup();
  const { NativeSelectionSheet } = load("src/components/NativeSelectionSheet.tsx");
  let dismissed = 0,
    isOpen = true;
  const onDismiss = () => dismissed++;
  const render = () =>
    h.render(() =>
      NativeSelectionSheet({ isOpen, onClose() {}, onDismiss, title: "Entry", children: "Draft" }),
    );
  render();
  isOpen = false;
  const closing = render();
  assert.equal(closing.type, "Modal");
  assert.equal(closing.props.visible, false);
  assert.equal(dismissed, 0);
  closing.props.onDismiss();
  assert.equal(dismissed, 1);
});

test("Android releases the sheet transition after its modal is hidden without waiting for an iOS-only event", () => {
  const { h, load } = setup("android");
  const { NativeSelectionSheet } = load("src/components/NativeSelectionSheet.tsx");
  let dismissed = 0,
    isOpen = false;
  const onDismiss = () => dismissed++;
  const render = () =>
    h.render(() =>
      NativeSelectionSheet({ isOpen, onClose() {}, onDismiss, title: "Entry", children: "Draft" }),
    );
  render();
  assert.equal(dismissed, 0);
  isOpen = true;
  render();
  assert.equal(dismissed, 0);
  isOpen = false;
  render();
  assert.equal(dismissed, 1);
  render();
  assert.equal(dismissed, 1);
});

test("saving prevents both native swipe dismissal and the close button", () => {
  const { load } = setup();
  const { NativeSelectionSheet } = load("src/components/NativeSelectionSheet.tsx");
  let closed = 0;
  const tree = NativeSelectionSheet({
    isOpen: true,
    dismissible: false,
    onClose: () => closed++,
    title: "Entry",
    children: "Content",
  });
  assert.equal(tree.props.allowSwipeDismissal, false);
  tree.props.onRequestClose();
  const close = nodes(tree).find((node) => node.type === "Header");
  assert.equal(close.props.saving, true);
  close.props.onClose();
  assert.equal(closed, 0);
});

test("sheets intercept native swipe attempts without disabling the close request", () => {
  const { load } = setup();
  const { NativeSelectionSheet } = load("src/components/NativeSelectionSheet.tsx");
  let requested = 0;
  const tree = NativeSelectionSheet({
    isOpen: true,
    title: "Entry",
    requiresCloseConfirmation: true,
    onClose: () => requested++,
    children: "Draft",
  });
  assert.equal(tree.props.allowSwipeDismissal, false);
  tree.props.onRequestClose();
  assert.equal(requested, 1);
  assert.equal(nodes(tree).find((node) => node.type === "Header").props.saving, false);
});

test("shared header preserves confirmation labels and rejects disabled or busy actions", () => {
  const { load } = setup();
  const { NativeSelectionSheet } = load("src/components/NativeSelectionSheet.tsx");
  let applied = 0,
    closed = 0;
  const render = (action) =>
    NativeSelectionSheet({
      isOpen: true,
      title: "필터",
      onClose: () => closed++,
      children: "Content",
      action,
    });
  const action = { label: "필터 적용", onPress: () => applied++ };
  const active = render(action);
  const header = nodes(active).find((node) => node.type === "Header");
  assert.equal(header.props.title, "필터");
  assert.equal(header.props.actionLabel, action.label);
  header.props.onAction();
  assert.equal(applied, 1);
  nodes(render({ ...action, disabled: true }))
    .find((node) => node.type === "Header")
    .props.onAction();
  const busy = render({ ...action, loading: true });
  assert.equal(busy.props.allowSwipeDismissal, false);
  busy.props.onRequestClose();
  const busyHeader = nodes(busy).find((node) => node.type === "Header");
  busyHeader.props.onClose();
  busyHeader.props.onAction();
  assert.equal(applied, 1);
  assert.equal(closed, 0);
});

test("filter sheet applies the selected transaction type and its categories together", () => {
  const { h, load } = setup();
  const { AllEntriesFilterSheet } = load("src/components/allEntries/AllEntriesFilterSheet.tsx");
  const { AllEntriesCategoryGroup } = load("src/components/allEntries/AllEntriesCategoryGroup.tsx");
  const applied = [];
  const render = () =>
    h.render(() =>
      AllEntriesFilterSheet({
        categories: [
          { id: "food", label: "Food", type: "expense", iconName: "coffee" },
          { id: "salary", label: "Salary", type: "income", iconName: "briefcase" },
        ],
        entryTypeFilter: "all",
        selectedCategoryIds: ["food"],
        onClose() {},
        onApply: (type, ids) => applied.push([type, [...ids]]),
      }),
    );
  let tree = render();
  assert.equal(tree.props.centerContent, undefined);
  const groups = nodes(tree).filter((node) => node.type === AllEntriesCategoryGroup);
  assert.deepEqual(
    groups.map((node) => node.props.type),
    ["expense", "income"],
  );
  groups[1].props.onToggle("salary");
  tree = render();
  const typeButtons = nodes(tree).filter((node) => node.type === "Pressable");
  assert.deepEqual(
    typeButtons.map((button) => button.props.children.props.children),
    ["전체", "지출만", "수입만"],
  );
  assert.equal(typeButtons[0].props.accessibilityState.selected, true);
  typeButtons[2].props.onPress();
  tree = render();
  assert.deepEqual(
    nodes(tree)
      .filter((node) => node.type === AllEntriesCategoryGroup)
      .map((node) => node.props.type),
    ["income"],
  );
  assert.equal(applied.length, 0);
  assert.equal(tree.props.action.label, "2개 필터 적용");
  tree.props.action.onPress();
  assert.deepEqual(applied, [["income", ["salary"]]]);
  const copy = load("src/constants/allEntries.ts").AllEntriesFilterCopy;
  const periodType = load(
    "src/components/allEntries/AllEntriesPeriodFilter.tsx",
  ).AllEntriesPeriodFilter;
  const reset = nodes(tree).find((node) => node.type === periodType).props.headingAction;
  assert.equal(reset.props.accessibilityLabel, copy.resetDraftAccessibilityLabel);
  reset.props.onPress();
  tree = render();
  tree.props.action.onPress();
  assert.deepEqual(applied[1], ["all", []]);
  h.unmount();
});

test("quick member filters switch directly between the whole book, my entries and a member", () => {
  const { h, load } = setup();
  const { AllEntriesActiveFilters } = load("src/components/allEntries/AllEntriesFilterBar.tsx");
  const selected = [];
  const props = {
    selectedCategoryIds: [],
    entryTypeFilter: "all",
    memberKeys: [],
    quickMembers: [
      { key: "id:self", label: "내 내역만" },
      { key: "id:other", label: "지민" },
    ],
    onSelectMember: (key) => selected.push(key),
  };
  const button = (label) => {
    const chip = nodes(h.render(() => AllEntriesActiveFilters(props))).find(
      (n) => n.props.label === label,
    );
    return chip.type(chip.props).props;
  };
  assert.equal(button("전체").accessibilityState.selected, true);
  const mine = button("내 내역만");
  assert.equal(mine.accessibilityLabel, "대상 구성원, 내 내역만");
  mine.onPress();
  props.memberKeys = ["id:self"];
  assert.equal(button("내 내역만").accessibilityState.selected, true);
  button("지민").onPress();
  props.memberKeys = ["id:other"];
  button("지민").onPress();
  button("전체").onPress();
  assert.deepEqual(selected, ["id:self", "id:other", null, null]);
  h.unmount();
});

test("member filter chips and the draft let users remove one member or reset all", () => {
  const { h, load } = setup();
  const { AllEntriesFilterSheet } = load("src/components/allEntries/AllEntriesFilterSheet.tsx");
  const { AllEntriesActiveFilters } = load("src/components/allEntries/AllEntriesFilterBar.tsx");
  const { AllEntriesMemberFilter } = load("src/components/allEntries/AllEntriesMemberFilter.tsx");
  const applied = [],
    removed = [];
  const props = {
    categories: [],
    selectedCategoryIds: [],
    entryTypeFilter: "all",
    members: [
      { key: "id:a", label: "가족" },
      { key: "id:b", label: "친구" },
    ],
    memberKeys: ["id:a", "id:b"],
  };
  const bar = h.render(() =>
    AllEntriesActiveFilters({ ...props, onRemoveMember: (key) => removed.push(key) }),
  );
  const chip = nodes(bar).find((node) => node.props.label === "구성원 · 가족");
  const target = chip.type(chip.props);
  const targetStyle = Object.assign({}, ...target.props.style({ pressed: false }));
  assert.ok(targetStyle.minHeight >= 44 && targetStyle.minWidth >= 44);
  target.props.onPress();
  assert.deepEqual(removed, ["id:a"]);
  h.unmount();
  const render = () =>
    h.render(() =>
      AllEntriesFilterSheet({
        ...props,
        memberOptions: { members: props.members, status: "ready" },
        onClose() {},
        onApply: (...args) => applied.push([...args[3]]),
      }),
    );
  let tree = render();
  assert.equal(tree.props.action.label, "2개 필터 적용");
  const memberChoices = (tree) =>
    nodes(
      AllEntriesMemberFilter(
        nodes(tree).find((node) => node.type === AllEntriesMemberFilter).props,
      ),
    ).filter((node) => node.type === "Pressable");
  const member = memberChoices(tree).find((n) => n.props.accessibilityLabel === "가족");
  assert.equal(member.props.accessibilityState.selected, true);
  member.props.onPress();
  tree = render();
  assert.equal(applied.length, 0);
  assert.equal(tree.props.action.label, "1개 필터 적용");
  assert.equal(memberChoices(tree)[0].props.accessibilityState.selected, false);
  tree.props.action.onPress();
  nodes(tree)
    .find((node) => node.props.headingAction)
    .props.headingAction.props.onPress();
  render().props.action.onPress();
  assert.deepEqual(applied, [["id:b"], []]);
  h.unmount();
});

test("members can be selected together from an ordinary search and a failed lookup has a local retry", () => {
  const { h, load } = setup();
  const { AllEntriesFilterSheet } = load("src/components/allEntries/AllEntriesFilterSheet.tsx");
  const { AllEntriesMemberFilter } = load("src/components/allEntries/AllEntriesMemberFilter.tsx");
  let retried = 0;
  const applied = [];
  const memberOptions = { status: "failed", retry: () => retried++ };
  const render = () =>
    h.render(() =>
      AllEntriesFilterSheet({
        categories: [],
        entryTypeFilter: "expense",
        selectedCategoryIds: ["food"],
        memberKeys: [],
        memberOptions,
        onClose() {},
        onApply: (type, categories, _, members) => applied.push([type, ...categories, ...members]),
      }),
    );
  const buttons = () =>
    nodes(
      AllEntriesMemberFilter(
        nodes(render()).find((node) => node.type === AllEntriesMemberFilter).props,
      ),
    ).filter((node) => node.type === "Pressable");
  buttons()[0].props.onPress();
  assert.equal(retried, 1);
  render().props.action.onPress();
  assert.deepEqual(applied, [["expense", "food"]]);
  memberOptions.status = "ready";
  memberOptions.members = [
    { key: "id:one", label: "가족 (본인)" },
    { key: "id:two", label: "가족" },
  ];
  buttons()[0].props.onPress();
  buttons()[1].props.onPress();
  assert.equal(render().props.action.label, "4개 필터 적용");
  render().props.action.onPress();
  assert.deepEqual(applied[1], ["expense", "food", "id:one", "id:two"]);
  h.unmount();
});

test("period edits stay in the filter draft until apply and reset clears the period", () => {
  const { h, load } = setup();
  const { AllEntriesFilterSheet } = load("src/components/allEntries/AllEntriesFilterSheet.tsx");
  const { AllEntriesPeriodFilter } = load("src/components/allEntries/AllEntriesPeriodFilter.tsx");
  const applied = [];
  const render = () =>
    h.render(() =>
      AllEntriesFilterSheet({
        categories: [],
        entryTypeFilter: "all",
        selectedCategoryIds: [],
        dateRange: null,
        onClose() {},
        onApply: (...args) => applied.push(args),
      }),
    );
  let tree = render();
  const range = { startDate: "2026-01-01", endDate: "2026-01-31" };
  nodes(tree)
    .find((n) => n.type === AllEntriesPeriodFilter)
    .props.onChange(range);
  tree = render();
  assert.equal(applied.length, 0);
  assert.equal(nodes(tree).find((n) => n.type === AllEntriesPeriodFilter).props.range, range);
  tree.props.action.onPress();
  assert.equal(applied[0][2], range);
  const copy = load("src/constants/allEntries.ts").AllEntriesFilterCopy;
  const reset = nodes(tree).find((n) => n.type === AllEntriesPeriodFilter).props.headingAction;
  assert.equal(reset.props.accessibilityLabel, copy.resetDraftAccessibilityLabel);
  reset.props.onPress();
  tree = render();
  tree.props.action.onPress();
  assert.equal(applied[1][2], null);
  h.unmount();
});

test("selection sheet places a custom selector in the header center while retaining close and apply", () => {
  const { load } = setup();
  const { NativeSelectionSheet } = load("src/components/NativeSelectionSheet.tsx");
  const center = { type: "Selector", props: {} };
  let applied = 0,
    closed = 0;
  const tree = NativeSelectionSheet({
    isOpen: true,
    title: "Filter",
    centerContent: center,
    children: null,
    onClose: () => closed++,
    action: { label: "Apply", onPress: () => applied++ },
  });
  const header = nodes(tree).find((node) => node.type === "Header");
  assert.equal(header.props.centerContent, center);
  header.props.onAction();
  header.props.onClose();
  assert.equal(applied, 1);
  assert.equal(closed, 1);
});
