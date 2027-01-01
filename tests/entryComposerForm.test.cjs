const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const { loadSettings, nodes: nativeNodes, renderTree } = require("./settingsViews.cjs");

const jsx = (type, props) => ({ type, props });
const load = modules({
  react: { useRef: () => ({ current: null }) },
  "@expo/vector-icons": { Feather: "Icon" },
  "react/jsx-runtime": { jsx, jsxs: jsx },
  "react-native": {
    Keyboard: { dismiss() {} },
    Pressable: "Pressable",
    View: "View",
    Text: "Text",
    TextInput: "TextInput",
    StyleSheet: { create: (value) => value, hairlineWidth: 0.5 },
  },
  "src/components/CategorySelector.tsx": { CategorySelector: "Categories" },
  "src/components/EntryDateSelector.tsx": { EntryDateSelector: "DateSelector" },
  "src/components/EntryTypeToggleButton.tsx": { EntryTypeToggleButton: "TypeSelector" },
  "src/components/entryComposer/EntryAssetLinkFields.tsx": { EntryAssetLinkFields: "Assets" },
  "src/components/entryComposer/EntryComposerDetails.tsx": { EntryComposerDetails: "Details" },
});

const { EntryComposerForm } = load("src/components/entryComposer/EntryComposerForm.tsx");
const nodes = (node) =>
  Array.isArray(node)
    ? node.flatMap(nodes)
    : node?.props
      ? [node, ...nodes(node.props.children)]
      : [];
const detailToggle = (tree) => tree.find((node) => node.props.accessibilityLabel === "추가 정보");

test("each entry type is its own tab and tapping the current or locked type has no effect", () => {
  const { EntryTypeToggleButton } = loadSettings({
    "src/contexts/ExpenseTextColorContext.tsx": { useExpenseTextColor: () => ({ textStyle: {} }) },
  })("src/components/EntryTypeToggleButton.tsx");
  for (const selectedType of ["expense", "income"]) {
    const calls = [];
    const render = (disabled) =>
      renderTree(
        EntryTypeToggleButton({
          selectedType,
          disabled,
          onSelectType: (value) => calls.push(value),
        }),
      );
    const group = render(false);
    assert.ok(group.props.style[0].minHeight >= 44);
    const tabs = (root) =>
      nativeNodes(root).filter((node) => node.props.accessibilityRole === "tab");
    const options = tabs(group);
    assert.equal(options.length, 2);
    const active = selectedType === "expense" ? 0 : 1;
    assert.equal(options[active].props.accessibilityState.selected, true);
    options[active].props.onPress();
    for (const button of tabs(render(true))) {
      assert.equal(button.props.disabled, true);
      button.props.onPress();
    }
    assert.deepEqual(calls, []);
    options[1 - active].props.onPress();
    assert.deepEqual(calls, [selectedType === "expense" ? "income" : "expense"]);
  }
});

test("category tiles highlight only the selection and keep a check for multi-select filters", () => {
  const ui = loadSettings();
  const colors = ui("src/constants/colors.ts").getAppColors();
  const { CategoryGridItem } = ui("src/components/categorySelector/CategoryGridItem.tsx");
  const tile = (variant, isActive) =>
    renderTree(
      CategoryGridItem({
        category: { id: "food", label: "식비", iconName: "coffee" },
        variant,
        isActive,
      }),
    );
  const style = (node) => Object.assign({}, ...node.props.style);
  const checked = (node) => nativeNodes(node).some((part) => part.props.name === "check");
  const normal = tile("entry", false);
  const selected = tile("entry", true);
  assert.equal(style(normal).borderColor, colors.transparent);
  assert.equal(style(normal).backgroundColor, undefined);
  assert.equal(style(normal).borderWidth, style(selected).borderWidth);
  assert.equal(style(selected).borderColor, colors.primary);
  assert.equal(style(selected).backgroundColor, colors.surfaceStrong);
  assert.equal(checked(selected), false);
  assert.equal(checked(tile("filter", false)), false);
  assert.equal(checked(tile("filter", true)), true);
});

const clearButtons = (tree) =>
  tree.filter(
    (node) => node.type === "Pressable" && node.props.accessibilityState?.expanded === undefined,
  );

test("the first new form guides in place while missing fields take priority", () => {
  const { EntryRegistrationCopy } = load("src/constants/entryRegistration.ts");
  const { getEntryComposerInvalidField } = load("src/utils/entryComposer.ts");
  const draft = { type: "expense", amount: "", content: "", note: "", categoryId: "" };
  const hint = () =>
    nodes(
      EntryComposerForm({
        composer: { draft },
        showEntryHints: true,
        invalidField: getEntryComposerInvalidField(draft),
      }),
    ).find((n) => n.type === "Categories").props.hint;
  assert.match(hint(), /금액과 내용/);
  draft.amount = "12000";
  assert.equal(hint(), EntryRegistrationCopy.contentRequired);
  draft.content = "점심";
  assert.equal(hint(), EntryRegistrationCopy.categoryRequired);
  draft.categoryId = "food";
  assert.match(hint(), /체크 버튼/);
});

test("the entry hint follows the first missing field without prompting before input", () => {
  const { EntryRegistrationCopy } = load("src/constants/entryRegistration.ts");
  const { getEntryComposerInvalidField } = load("src/utils/entryComposer.ts");
  const draft = { type: "expense", amount: "", content: "", note: "", categoryId: "" };
  const hint = () =>
    nodes(
      EntryComposerForm({
        composer: { draft },
        invalidField: getEntryComposerInvalidField(draft),
      }),
    ).find((n) => n.type === "Categories").props.hint;
  assert.equal(hint(), undefined);
  draft.amount = "12000";
  assert.equal(hint(), EntryRegistrationCopy.contentRequired);
  draft.content = "점심";
  assert.equal(hint(), EntryRegistrationCopy.categoryRequired);
  draft.categoryId = "expense-food";
  assert.equal(hint(), undefined);
  draft.amount = "";
  assert.equal(hint(), EntryRegistrationCopy.amountRequired);
});

test("each populated input has an X that only clears its own value and respects the input lock", () => {
  const changes = [];
  let edited = 0;
  const focused = [];
  const props = {
    detailsExpanded: true,
    inputRef: { current: null },
    composer: {
      draft: { type: "expense", amount: "8500", content: "Lunch", note: "Memo" },
      update: (...args) => changes.push(args),
    },
    disabled: false,
    onChangeText: () => edited++,
  };
  const form = nodes(EntryComposerForm(props));
  const buttons = clearButtons(form);
  form
    .filter((node) => node.type === "TextInput")
    .forEach(({ props }, index) => {
      props.ref.current = { focus: () => focused.push(index) };
    });
  assert.deepEqual(
    buttons.map((node) => node.props.accessibilityLabel),
    ["금액 지우기", "내용 지우기", "메모 비우기"],
  );
  buttons.forEach((button) => button.props.onPress());
  assert.deepEqual(changes, [
    ["amount", ""],
    ["content", ""],
    ["note", ""],
  ]);
  assert.equal(edited, 3);
  clearButtons(nodes(EntryComposerForm({ ...props, disabled: true }))).forEach((button) => {
    assert.equal(button.props.disabled, true);
    button.props.onPress();
  });
  assert.equal(changes.length, 3);
  assert.deepEqual(focused, [0, 1, 2]);
  assert.equal(
    clearButtons(
      nodes(
        EntryComposerForm({
          detailsExpanded: true,
          composer: { draft: { amount: "", content: "", note: "", type: "expense" } },
        }),
      ),
    ).length,
    0,
  );
});

test("the amount row shows only the formatted number and its clear button, without a unit", () => {
  const draft = { type: "expense", amount: "", content: "", note: "" };
  for (const [amount, display] of [
    ["", ""],
    ["0", "0"],
    ["8500", "8,500"],
    ["536821.50", "536,821.50"],
    ["1234567890123", "1,234,567,890,123"],
  ]) {
    draft.amount = amount;
    const form = nodes(EntryComposerForm({ composer: { draft } }));
    const input = form.find((node) => node.type === "TextInput");
    assert.equal(input.props.placeholder, "금액");
    assert.equal(input.props.value, display);
    assert.equal(input.props.style.fontSize, amount ? 24 : 16);
    if (amount) assert.equal(input.props.style.fontWeight, "700");
    assert.equal(input.props.style.flex, 1);
    assert.equal(
      form.some((node) => node.props.children === "원"),
      false,
    );
    assert.equal(
      form.some((node) => node.props.accessibilityLabel === "금액 지우기"),
      Boolean(amount),
    );
  }
});

test("quick entry keeps the memo card directly below the category when details are folded or open", () => {
  const draft = { type: "expense", amount: "", content: "", categoryId: "", note: "" };
  const composer = {
    draft,
    update(key, value) {
      draft[key] = value;
    },
  };
  let expanded = false;
  const render = (overrides = {}) =>
    nodes(
      EntryComposerForm({
        composer,
        disabled: false,
        visible: true,
        detailsExpanded: expanded,
        onChangeDetailsExpanded: (value) => {
          expanded = value;
        },
        ...overrides,
      }),
    );
  const fields = (tree) => tree.filter((node) => node.type === "TextInput");
  const compact = render();
  assert.deepEqual(
    fields(compact).map((node) => node.props.accessibilityLabel),
    ["금액", "내용", "메모"],
  );
  assert.equal(fields(compact)[0].props.style.minHeight, fields(compact)[1].props.style.minHeight);
  const memoCardBelowCategory = (tree) => {
    const sections = tree[0].props.children;
    const index = sections.findIndex((node) => node?.type === "Categories");
    assert.ok(index >= 0);
    const card = sections[index + 1];
    assert.ok(nodes(card).includes(fields(tree)[2]));
    const details = sections[index + 2];
    assert.equal(details.props.style.gap, load("src/constants/layout.ts").SectionLayout.titleGap);
    assert.equal(details.props.children[0], detailToggle(tree));
    return card;
  };
  memoCardBelowCategory(compact);
  assert.equal(
    compact.some((node) => node.type === "Details" || node.type === "Assets"),
    false,
  );
  assert.deepEqual(
    compact
      .filter((node) => node.type === "Pressable")
      .map((node) => node.props.accessibilityLabel),
    ["추가 정보"],
  );
  assert.equal(detailToggle(compact).props.accessibilityState.expanded, false);
  detailToggle(render({ disabled: true })).props.onPress();
  assert.equal(expanded, false);
  detailToggle(compact).props.onPress();
  const open = render();
  assert.equal(detailToggle(open).props.accessibilityState.expanded, true);
  assert.equal(open.find((node) => node.type === "Assets").props.visible, true);
  assert.equal(open.find((node) => node.type === "Details").props.composer, composer);
  const [amount, , note] = fields(open);
  const memoCard = memoCardBelowCategory(open);
  const sections = open[0].props.children.at(-1).props.children.at(-1);
  assert.equal(nodes(sections).includes(note), false);
  assert.equal(sections.type, "Details");
  assert.equal(sections.props.expanded, true);
  assert.equal(sections.props.children.type, "Assets");
  assert.equal(
    nodes(memoCard).some((n) => n.type === "Icon" || n.type === "Text"),
    false,
  );
  assert.ok(memoCard.props.style.borderRadius > 0);
  assert.equal(
    memoCard.props.style.backgroundColor,
    load("src/constants/colors.ts").getAppColors().surfaceMuted,
  );
  assert.equal(note.props.placeholder, "메모");
  assert.equal(note.props.style, amount.props.style);
  assert.equal(note.props.placeholderTextColor, amount.props.placeholderTextColor);
  assert.equal(note.props.multiline, true);
  assert.equal(fields(open).filter((field) => field.props.accessibilityLabel === "메모").length, 1);
  const memo = "카드 영수증\n주말 장보기";
  note.props.onChangeText(memo);
  detailToggle(open).props.onPress();
  const folded = render();
  assert.equal(fields(folded)[2].props.value, memo);
  const amended = "수정한 메모";
  fields(folded)[2].props.onChangeText(amended);
  detailToggle(folded).props.onPress();
  assert.equal(fields(render())[2].props.value, amended);
});

test("the recent cash selector stays under content without duplicating itself in details", () => {
  const draft = { type: "expense", amount: "3000", content: "빵", note: "", categoryId: "food" };
  for (const expanded of [true, false]) {
    const tree = nodes(
      EntryComposerForm({
        visible: true,
        composer: { draft },
        cashShortcut: true,
        detailsExpanded: expanded,
      }),
    );
    const assets = tree.filter((n) => n.type === "Assets");
    assert.equal(assets.length, 1);
    assert.equal(assets[0].props.visible, true);
    const index = tree.indexOf(assets[0]);
    assert.ok(
      index > tree.indexOf(tree.find((n) => n.type === "TextInput" && n.props.value === "빵")),
    );
    assert.ok(index < tree.indexOf(tree.find((n) => n.type === "Categories")));
  }
});

test("repayment selection opens optional inputs and a blocking asset issue stays visible", () => {
  const { AssetLinkConfig } = load("src/constants/assetLink.ts");
  const draft = {
    type: "expense",
    amount: "100",
    content: "대출",
    categoryId: "",
    note: "",
    installmentMonths: 3,
  };
  let expanded = false;
  const render = (extra = {}) =>
    nodes(
      EntryComposerForm({
        composer: {
          draft,
          update(key, value) {
            draft[key] = value;
          },
        },
        visible: true,
        disabled: false,
        detailsExpanded: expanded,
        onChangeDetailsExpanded: (value) => {
          expanded = value;
        },
        ...extra,
      }),
    );
  const select = (tree) =>
    tree
      .find((node) => node.type === "Categories")
      .props.onSelectCategory({ id: AssetLinkConfig.loanCategoryId, label: "대출 상환" });
  select(render({ disabled: true }));
  assert.equal(expanded, false);
  assert.equal(draft.installmentMonths, 3);
  select(render());
  assert.equal(expanded, true);
  assert.equal(draft.installmentMonths, 1);
  assert.equal(draft.categoryId, AssetLinkConfig.loanCategoryId);
  const lockedOpen = render({ detailsExpanded: false, detailsRequired: true });
  assert.equal(detailToggle(lockedOpen), undefined);
  assert.equal(lockedOpen.find((n) => n.type === "Assets").props.visible, true);
  assert.equal(lockedOpen.filter((n) => n.props.accessibilityLabel === "메모").length, 1);
  const folded = render({ detailsExpanded: false });
  assert.equal(folded.filter((n) => n.props.accessibilityLabel === "메모").length, 1);
  assert.equal(folded.find((n) => n.type === "Assets").props.visible, false);
  assert.equal(folded.find((n) => n.type === "Details").props.expanded, false);
});

test("folded details summarize only non-default values and do not repeat the cash shortcut", () => {
  const draft = {
    type: "expense",
    amount: "",
    content: "",
    note: "",
    categoryId: "food",
    photoAttachments: [],
    targetMemberId: "self",
    targetMemberName: "지민",
    installmentMonths: 1,
  };
  const summary = (expanded = false, cashShortcut = false) =>
    detailToggle(
      nodes(
        EntryComposerForm({
          composer: { draft, userId: "self" },
          detailsExpanded: expanded,
          cashShortcut,
        }),
      ),
    ).props.accessibilityValue?.text;
  assert.equal(summary(), undefined);
  draft.targetMemberId = "other";
  draft.installmentMonths = 3;
  draft.photoAttachments = [{ uri: "file" }];
  assert.equal(summary(), "3개월 · 지민 · 첨부 1개");
  assert.equal(summary(true), undefined);
  draft.installmentMonths = 1;
  draft.assetLink = { cashAssetId: "checking" };
  assert.match(summary(), /자산 연동/);
  assert.doesNotMatch(summary(false, true), /자산 연동/);
});

test("all fields and expanded details update the same draft", () => {
  const changes = [];
  let dismissed = 0;
  const composer = {
    draft: { type: "expense", amount: "", content: "", note: "", categoryId: "" },
    update: (...args) => changes.push(args),
  };
  const props = {
    composer,
    bookId: "book",
    detailsExpanded: true,
    disabled: false,
    editing: false,
    inputRef: { current: null },
    onChangeText: () => dismissed++,
  };
  const all = nodes(EntryComposerForm(props));
  assert.equal(
    all.some((node) => node.type === "DateSelector"),
    false,
  );
  const typeSelector = all.find((node) => node.type === "TypeSelector");
  assert.ok(all.indexOf(typeSelector) < all.findIndex((node) => node.type === "TextInput"));
  typeSelector.props.onSelectType("expense");
  assert.equal(changes.length, 0);
  typeSelector.props.onSelectType("income");
  assert.deepEqual(changes.splice(0), [
    ["type", "income"],
    ["category", ""],
    ["categoryId", ""],
  ]);
  nodes(EntryComposerForm({ ...props, disabled: true }))
    .find((node) => node.type === "TypeSelector")
    .props.onSelectType("income");
  assert.equal(changes.length, 0);
  const details = all.find((node) => node.type === "Details");
  assert.equal(details.props.showDate, false);
  const inputs = all.filter((node) => node.type === "TextInput");
  assert.equal(inputs.length, 3);
  assert.deepEqual(
    inputs.map((input) => input.props.style.fontSize),
    [16, 16, 16],
  );
  inputs[0].props.onChangeText("1,234");
  inputs[1].props.onChangeText("Lunch");
  inputs[2].props.onChangeText("With friends");
  all
    .find((node) => node.type === "Categories")
    .props.onSelectCategory({ id: "food", label: "Food" });
  assert.deepEqual(changes, [
    ["amount", "1234"],
    ["content", "Lunch"],
    ["note", "With friends"],
    ["category", "Food"],
    ["categoryId", "food"],
  ]);
  assert.equal(dismissed, 3);
  assert.equal(all.find((node) => node.type === "Details").props.composer, composer);
  assert.equal(inputs[1].props.multiline, true);
  assert.equal(inputs[2].props.multiline, true);
  const locked = nodes(EntryComposerForm({ ...props, disabled: true })).filter(
    (node) => node.type === "TextInput",
  );
  locked.forEach((node) => {
    assert.equal(node.props.editable, false);
    node.props.onChangeText("ignored");
  });
  assert.equal(changes.length, 5);
});

test("the composer preserves fractional repayment estimates through display and editing", () => {
  const { AssetLinkConfig } = load("src/constants/assetLink.ts");
  const { estimateLoanPayment } = load("src/utils/loanRepayment.ts");
  const estimate = estimateLoanPayment(100000000, "5", 360, "annuity");
  const draft = {
    type: "expense",
    amount: estimate.total,
    categoryId: AssetLinkConfig.loanCategoryId,
  };
  const composer = {
    draft,
    update: (key, value) => {
      draft[key] = value;
    },
  };
  const amount = () =>
    nodes(EntryComposerForm({ composer })).find((node) => node.type === "TextInput").props;
  assert.equal(amount().value, "536,821.62");
  amount().onChangeText("536,821.");
  assert.equal(draft.amount, "536821.");
  assert.equal(amount().value, "536,821.");
  amount().onChangeText("536,821.50");
  assert.equal(draft.amount, "536821.50");
  draft.categoryId = "other";
  assert.equal(amount().value, "536,821.50");
  amount().onChangeText("536,821.5");
  assert.equal(draft.amount, "536821.5");
  amount().onChangeText("");
  assert.equal(amount().value, "");
  amount().onChangeText("8,500원");
  assert.equal(draft.amount, "8500");
  assert.equal(amount().value, "8,500");
});

test("native input flow ends at content and leaves optional memo outside the focus sequence", () => {
  const changes = [],
    focused = [];
  const amountRef = { current: null };
  const props = {
    detailsExpanded: true,
    composer: {
      draft: { type: "expense", amount: "8500", content: "Lunch", note: "" },
      update: (...args) => changes.push(args),
    },
    disabled: false,
    inputRef: amountRef,
  };
  const inputs = nodes(EntryComposerForm(props)).filter((node) => node.type === "TextInput");
  const [amount, content, note] = inputs;
  assert.equal(amount.props.ref, amountRef);
  assert.equal(amount.props.keyboardType, "decimal-pad");
  assert.equal(amount.props.inputAccessoryViewButtonLabel, "다음: 내용");
  assert.equal(amount.props.returnKeyType, "next");
  assert.equal(amount.props.submitBehavior, "submit");
  assert.equal(content.props.returnKeyType, "done");
  assert.equal(content.props.submitBehavior, "blurAndSubmit");
  content.props.ref.current = { focus: () => focused.push("content") };
  note.props.ref.current = { focus: () => focused.push("note") };
  amount.props.onSubmitEditing();
  content.props.onSubmitEditing();
  assert.deepEqual(focused, ["content"]);
  assert.deepEqual(changes, []);
  assert.equal(note.props.multiline, true);
  assert.equal(note.props.submitBehavior, "newline");
  const locked = nodes(EntryComposerForm({ ...props, disabled: true })).filter(
    (node) => node.type === "TextInput",
  );
  locked[1].props.ref.current = { focus: () => focused.push("blocked") };
  locked.forEach((input) => input.props.onSubmitEditing());
  assert.deepEqual(focused, ["content"]);
});
