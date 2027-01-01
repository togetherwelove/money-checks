const test = require("node:test");
const assert = require("node:assert/strict");
const { jsx } = require("react/jsx-runtime");
const { loadSettings, renderTree, nodes, native } = require("./settingsViews.cjs");

test("menu and account divide only visible rows, across the full card width", () => {
  const load = loadSettings();
  const { SettingsGroup } = load("src/components/appSettings/SettingsGroup.tsx");
  const { SettingsRow } = load("src/components/appSettings/SettingsRow.tsx");
  const { SettingsMenuLinks } = load("src/components/appSettings/SettingsMenuLinks.tsx");
  const { buildAllMenuSections } = load("src/lib/menuItems.ts");
  const { getSettingsGroupStyles, SettingsGroupDesign } = load(
    "src/constants/settingsGroupStyles.ts",
  );
  const { tutorialTargets } = load("src/lib/tutorialTargets.ts");
  const styles = getSettingsGroupStyles();
  const sections = buildAllMenuSections({
    hasSharedLedgerNotifications: true,
    showAnnualReportDownload: true,
  });
  const menu = nodes(renderTree(SettingsMenuLinks({ sections, onSelect() {} })));
  const cards = menu.filter((n) => n.props.style === styles.card);
  const dividers = (card) => nodes(card).filter((n) => n.props.style === styles.divider);
  assert.deepEqual(
    cards.map((card) => dividers(card).length),
    [1, 0, 1, 1],
  );
  const account = renderTree(
    jsx(SettingsGroup, {
      children: [
        jsx(SettingsRow, { label: "Email" }, "mail"),
        null,
        false,
        jsx(SettingsRow, { label: "Plan" }, "plan"),
      ],
    }),
  );
  assert.equal(dividers(account).length, 1);
  assert.equal(styles.divider.marginStart ?? 0, 0);
  assert.equal(styles.divider.marginEnd ?? 0, 0);
  assert.equal(styles.row.paddingHorizontal, SettingsGroupDesign.horizontalPadding);
  assert.equal(styles.divider.height, native.StyleSheet.hairlineWidth);
  assert.equal(styles.row.borderBottomWidth ?? 0, 0);
  const buttons = menu.filter((n) => n.type === "Pressable");
  const arrows = menu.filter((n) => n.props.name === "chevron-right");
  assert.ok(arrows.length > 0 && arrows.length < buttons.length);
  assert.ok(arrows.every((n) => n.props.size === SettingsGroupDesign.chevronSize));
  assert.ok(SettingsGroupDesign.chevronSize < SettingsGroupDesign.iconSize);
  assert.equal(buttons[1].props.ref, tutorialTargets.sharing.ref);
  assert.equal(buttons[2].props.ref, undefined);
  assert.equal(buttons[1].props.collapsable, false);
  assert.match(buttons[1].props.accessibilityLabel, /새 알림 있음/);
  const disabledMenu = renderTree(
    SettingsMenuLinks({
      sections: [{ items: [{ label: "내 계정", targetScreen: "account", disabled: true }] }],
      onSelect() {},
    }),
  );
  const disabled = nodes(disabledMenu).find((n) => n.type === "Pressable").props;
  assert.ok(disabled.accessibilityState.disabled);
  assert.ok(disabled.style({ pressed: true }).includes(styles.disabled));
  assert.ok(!disabled.style({ pressed: true }).includes(styles.pressed));
  assert.ok(buttons[0].props.style({ pressed: true }).includes(styles.pressed));
  assert.equal(menu.filter((n) => n.props.style === styles.iconSlot).length, buttons.length);
});

test("Plus lists ChatGPT recording and totals as the fourth benefit with a speech bubble", () => {
  const load = loadSettings();
  const { SubscriptionBenefits } = load("src/components/SubscriptionBenefits.tsx");
  const { getSubscriptionPageStyles } = load("src/constants/subscriptionPageStyles.ts");
  const { getSettingsGroupStyles } = load("src/constants/settingsGroupStyles.ts");
  const { SystemIcons } = load("src/constants/systemIcons.ts");
  let opened = 0;
  const promotions = {
    plus_no_ads: { title: "광고 제거", description: "광고 없이 쓰세요." },
    plus_books: { title: "가계부", description: "여러 개의 가계부" },
    plus_members: { title: "공유", description: "함께 쓰세요." },
    plus_chatgpt: {
      title: "대화로 기록하는 가계부",
      description: "ChatGPT에 알뜰을 연결해 수입과 지출을 기록하고, 기간별 합계를 확인하세요.",
    },
  };
  const render = () =>
    nodes(renderTree(SubscriptionBenefits({ promotions, onOpenChatGpt: () => opened++ })));
  const tree = render();
  const rows = tree.filter((n) => n.props.style === getSubscriptionPageStyles().benefit);
  assert.equal(rows.length, 4);
  assert.equal(tree.filter((n) => n.props.style === getSettingsGroupStyles().divider).length, 3);
  const chat = nodes(rows.at(-1));
  const icon = chat.find((n) => n.type === "Icon").props.name;
  assert.equal(icon, "message-circle");
  assert.equal(SystemIcons[icon], "message");
  const actions = tree.filter((node) => node.type === "Pressable");
  assert.equal(actions.length, 1);
  assert.equal(actions[0].props.accessibilityRole, "button");
  assert.ok(nodes(actions[0]).includes(rows.at(-1)));
  assert.ok(chat.some((n) => n.props.children === "연결 방법"));
  actions[0].props.onPress();
  assert.equal(opened, 1);
  assert.ok(chat.some((n) => n.props.children === "대화로 기록하는 가계부"));
  assert.ok(
    chat.some(
      (n) => n.type === "Text" && /ChatGPT.*연결.*수입과 지출.*기간별 합계/.test(n.props.children),
    ),
  );
  const subscribed = nodes(renderTree(SubscriptionBenefits({ promotions })));
  assert.ok(subscribed.some((node) => node.props.children === promotions.plus_chatgpt.title));
  assert.ok(
    !subscribed.some((node) => node.type === "Pressable" || node.props.children === "연결 방법"),
  );
  delete promotions.plus_books;
  delete promotions.plus_chatgpt;
  const reduced = render();
  assert.equal(reduced.filter((n) => n.props.style === getSettingsGroupStyles().divider).length, 1);
  assert.ok(!reduced.some((n) => n.type === "Pressable"));
  assert.equal(SubscriptionBenefits({ promotions: {}, onOpenChatGpt() {} }), null);
});

test("long emails retain selection, the full accessible address and an optional badge", () => {
  const load = loadSettings();
  const { SettingsEmailRow } = load("src/components/accountScreen/SettingsEmailRow.tsx");
  const email = "verylongemailaddress@privaterelay.appleid.com";
  for (const badge of [undefined, "비공개"]) {
    const tree = nodes(renderTree(SettingsEmailRow({ label: "이메일", email, badge })));
    const address = tree.find((n) => n.props.children === email);
    assert.equal(address.props.ellipsizeMode, "middle");
    assert.equal(address.props.selectable, true);
    assert.equal(address.props.accessibilityLabel, email);
    assert.equal(tree.filter((n) => n.props.children === "비공개").length, badge ? 1 : 0);
  }
});

test("help links and support packages keep the correct roles, enabled state and actions", async () => {
  const actions = [];
  const load = loadSettings({
    "react-native": {
      ...native,
      Linking: {
        async openURL(url) {
          actions.push(url);
          throw Error("offline");
        },
      },
    },
    "src/lib/nativeToast.ts": { showNativeToast: (message) => actions.push(message) },
  });
  const { HelpScreen } = load("src/screens/HelpScreen.tsx");
  const { HelpLinkItems, HelpCopy } = load("src/constants/help.ts");
  const help = nodes(
    renderTree(
      HelpScreen({
        onOpenFaq: () => actions.push("faq"),
        onOpenSupport: () => actions.push("support"),
      }),
    ),
  );
  const buttons = help.filter((n) => n.type === "Pressable");
  assert.equal(buttons[0].props.accessibilityRole, "button");
  assert.equal(buttons[1].props.accessibilityRole, "link");
  buttons[0].props.onPress();
  buttons[1].props.onPress();
  await new Promise(setImmediate);
  assert.deepEqual(actions, ["faq", HelpLinkItems[0].url, HelpCopy.linkError]);
  const supportRow = buttons.find((button) => button.props.accessibilityLabel === "개발자 후원");
  assert.equal(supportRow.props.accessibilityRole, "button");
  supportRow.props.onPress();
  assert.equal(actions.at(-1), "support");
  const { SupportScreen } = load("src/screens/SupportScreen.tsx");
  const packages = [{ identifier: "support_small", priceLabel: "₩1,000" }];
  const support = nodes(
    renderTree(
      SupportScreen({ packages, isLoading: false, onPurchasePackage: (id) => actions.push(id) }),
    ),
  );
  const tips = support.filter((n) => n.type === "Pressable");
  assert.deepEqual(
    tips.map((n) => n.props.disabled),
    [false, true, true],
  );
  assert.equal(tips[0].props.accessibilityValue.text, packages[0].priceLabel);
  tips[0].props.onPress();
  assert.equal(actions.at(-1), packages[0].identifier);
  assert.equal(support.filter((n) => n.type === "Inset").length, 1);
});

test("the expense display row centers the value without a lock or Plus badge", () => {
  const load = loadSettings();
  const { CalendarHeatmapSetting } = load("src/components/appSettings/CalendarHeatmapSetting.tsx");
  const { SettingsGroupDesign } = load("src/constants/settingsGroupStyles.ts");
  for (const mode of ["highlight", "background", "off"]) {
    const tree = renderTree(CalendarHeatmapSetting({ mode, onOpen() {} }));
    assert.ok(!nodes(tree).some((n) => n.props.name === "lock" || n.props.children === "plus"));
    const row = Object.assign({}, ...tree.props.style({ pressed: false }));
    assert.equal(row.minHeight, SettingsGroupDesign.rowMinHeight);
    assert.equal(row.alignItems, "center");
    assert.equal(row.alignContent, "center");
  }
});

test("long values can move below their labels without shrinking icons or the tap target", () => {
  const load = loadSettings();
  const { SettingsValueRow } = load("src/components/appSettings/SettingsValueRow.tsx");
  const { getSettingsGroupStyles } = load("src/constants/settingsGroupStyles.ts");
  const styles = getSettingsGroupStyles();
  let opened = 0;
  const tree = nodes(
    renderTree(
      SettingsValueRow({
        label: "화면 모드",
        value: "시스템 설정 따르기",
        indicator: "down",
        onPress: () => opened++,
      }),
    ),
  );
  const button = tree.find((n) => n.type === "Pressable");
  const row = Object.assign({}, ...button.props.style({ pressed: false }));
  assert.equal(row.flexWrap, "wrap");
  assert.equal(row.minHeight, styles.row.minHeight);
  assert.ok(tree.some((n) => n.props.style === styles.valueAction));
  assert.equal(styles.valueAction.marginStart, "auto");
  assert.equal(styles.value.flexShrink, 1);
  button.props.onPress();
  assert.equal(opened, 1);
});

test("nickname and code inputs have one card, one field label and their own keyboard policy", () => {
  const load = loadSettings();
  const { SettingsInput } = load("src/components/appSettings/SettingsInput.tsx");
  const { getSettingsGroupStyles } = load("src/constants/settingsGroupStyles.ts");
  const group = getSettingsGroupStyles();
  for (const title of ["별명", undefined]) {
    const changes = [];
    const elements = nodes(
      renderTree(
        SettingsInput({
          title,
          placeholder: "입력",
          value: "",
          autoComplete: title ? "nickname" : "off",
          onChangeText: (value) => changes.push(value),
        }),
      ),
    );
    const field = elements.find((n) => n.type === "TextInput").props;
    assert.equal(elements.filter((n) => n.props.style === group.card).length, 1);
    assert.equal(field.accessibilityLabel, title ?? "입력");
    assert.equal(field.autoComplete, title ? "nickname" : "off");
    assert.equal(field.autoCorrect, false);
    field.onChangeText("새 값");
    assert.deepEqual(changes, ["새 값"]);
  }
});

test("photo rows preview by URI and remove by saved id or draft URI", () => {
  const load = loadSettings({
    "react-native": { ...native, Image: "Image", ScrollView: "Scroll" },
  });
  const { PhotoAttachmentList } = load("src/components/PhotoAttachmentList.tsx");
  const { PhotoAttachmentCopy: copy } = load("src/constants/photoAttachments.ts");
  const calls = [];
  const props = {
    attachments: [
      { uri: "file://a", id: "saved", fileName: "a.jpg" },
      { uri: "file://b", fileName: "b.jpg" },
    ],
    onPreview: (uri) => calls.push(uri),
    onRemove: (key) => calls.push(key),
  };
  assert.equal(PhotoAttachmentList({ ...props, attachments: [] }), null);
  const photos = nodes(renderTree(PhotoAttachmentList(props)));
  for (const label of [
    copy.preview("a.jpg"),
    copy.removeLabel("a.jpg"),
    copy.removeLabel("b.jpg"),
  ]) {
    photos.find((n) => n.props.accessibilityLabel === label).props.onPress();
  }
  assert.deepEqual(calls, ["file://a", "saved", "file://b"]);
  const support = nodes(
    renderTree(PhotoAttachmentList({ ...props, onPreview: undefined, disabled: true })),
  );
  const buttons = support.filter((n) => n.type === "Pressable");
  assert.equal(buttons.length, 2);
  assert.ok(buttons.every((n) => n.props.disabled));
});
