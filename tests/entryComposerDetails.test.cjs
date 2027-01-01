const { modules } = require("./annualReportHelpers.cjs");
const assert = require("node:assert/strict");
const { test } = require("node:test");

function mount(editing = false, onConvert, extra = {}) {
  const states = [],
    updates = [];
  let stateIndex = 0;
  const jsx = (type, props) => (typeof type === "function" ? type(props) : { type, props });
  const load = modules({
    react: {
      useState: (initial) => {
        const index = stateIndex++;
        if (!(index in states)) states[index] = initial;
        return [
          states[index],
          (next) => {
            states[index] = typeof next === "function" ? next(states[index]) : next;
          },
        ];
      },
    },
    "react/jsx-runtime": { jsx, jsxs: jsx },
    "react-native": {
      Keyboard: { dismiss() {} },
      View: "View",
      Text: "Text",
      StyleSheet: { create: (styles) => styles, hairlineWidth: 0.5 },
    },
    "src/components/ActionButton.tsx": { ActionButton: "ActionButton" },
    "src/components/EntryDateSelector.tsx": { EntryDateSelector: "EntryDateSelector" },
    "src/components/EntryInstallmentSelector.tsx": {
      EntryInstallmentSelector: "EntryInstallmentSelector",
    },
    "src/components/EntryTargetMemberSelector.tsx": {
      EntryTargetMemberSelector: "EntryTargetMemberSelector",
    },
    "src/components/EntryPhotoAttachmentField.tsx": {
      EntryPhotoAttachmentField: "EntryPhotoAttachmentField",
    },
    "src/components/InstallmentPickerModal.tsx": {
      InstallmentPickerModal: "InstallmentPickerModal",
    },
  });
  const { EntryComposerDetails } = load("src/components/entryComposer/EntryComposerDetails.tsx");
  const draft = {
    date: "2026-10-12",
    installmentMonths: 1,
    targetMemberId: "self",
    photoAttachments: [],
  };
  const members = [{ userId: "self" }, { userId: "other" }];
  const nodes = [];
  const visit = (node) => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (!node?.props) return;
    nodes.push(node);
    visit(node.props.children);
  };
  const render = () => {
    nodes.length = 0;
    stateIndex = 0;
    visit(
      EntryComposerDetails({
        editing,
        onConvert,
        ...extra,
        composer: {
          draft,
          members,
          ...extra.composer,
          pickPhotos: async () => {},
          update: (field, value) => {
            updates.push([field, value]);
            draft[field] = value;
          },
        },
      }),
    );
  };
  render();
  return { nodes, updates, render, draft, members, load };
}

test("member failure offers recovery instead of disconnecting the asset and keeps the other fields", () => {
  const composer = { membersFailed: true, members: [], retryMembers: () => retried++ };
  let retried = 0;
  const ui = mount(false, undefined, { composer, children: { type: "Assets", props: {} } });
  const copy = ui.load("src/constants/messages.ts").LedgerMembersCopy;
  const has = (type) => ui.nodes.some((node) => node.type === type);
  const caption = (text) => ui.nodes.some((node) => node.props.children === text);
  assert.ok(caption(copy.error));
  assert.ok(has("EntryPhotoAttachmentField") && has("EntryInstallmentSelector"));
  assert.ok(!has("Assets") && !has("EntryTargetMemberSelector"));
  ui.nodes.find((node) => node.props.label === copy.retry).props.onPress();
  assert.equal(retried, 1);
  Object.assign(composer, { membersFailed: false, membersLoading: true });
  ui.render();
  assert.ok(caption(copy.loading) && !has("Assets") && !has("ActionButton"));
  Object.assign(composer, { membersLoading: false, members: ui.members });
  ui.render();
  assert.ok(has("Assets") && has("EntryTargetMemberSelector"));
  assert.deepEqual(ui.updates, []);
});

test("a departed member can be explicitly replaced even when only the owner remains", () => {
  const owner = { userId: "self", displayName: "나" };
  const ui = mount(false, undefined, { composer: { members: [owner], targetMemberMissing: true } });
  ui.draft.targetMemberId = "other";
  ui.render();
  const copy = ui.load("src/constants/messages.ts").LedgerMembersCopy;
  assert.ok(ui.nodes.some((node) => node.props.children === copy.selectAgain));
  const selector = ui.nodes.find((node) => node.type === "EntryTargetMemberSelector");
  assert.equal(selector.props.selectedMemberId, "other");
  assert.equal(ui.updates.length, 0);
  selector.props.onSelectMember(owner);
  assert.equal(ui.draft.targetMemberId, "self");
});

test("new entry payment selector opens and changes installment months in the draft", () => {
  const ui = mount();
  ui.nodes.find((node) => node.type === "EntryInstallmentSelector").props.onRequestCustom();
  ui.render();
  const picker = ui.nodes.find((node) => node.type === "InstallmentPickerModal");
  assert.equal(picker.props.isOpen, true);
  picker.props.onSelectInstallmentMonths(3);
  ui.render();
  assert.equal(
    ui.nodes.find((node) => node.type === "EntryInstallmentSelector").props.installmentMonths,
    3,
  );
  assert.deepEqual(ui.updates, [["installmentMonths", 3]]);
});

test("details member change retains identity and updates member display name together", () => {
  const ui = mount();
  ui.nodes
    .find((node) => node.type === "EntryTargetMemberSelector")
    .props.onSelectMember({ userId: "other", displayName: "다른 구성원" });
  assert.deepEqual(ui.updates, [
    ["targetMemberId", "other"],
    ["targetMemberName", "다른 구성원"],
  ]);
});

test("payment, member and photo use separate cards and custom input opens a sheet", () => {
  const ui = mount(false, undefined, { showDate: false });
  const sections = ui.nodes[0].props.children.filter(Boolean);
  assert.equal(sections.length, 3);
  const { EntryComposerUi } = ui.load("src/constants/entryComposer.ts");
  const { surfaceMuted } = ui.load("src/constants/colors.ts").getAppColors();
  assert.equal(ui.nodes[0].props.style.gap, EntryComposerUi.sheetSectionGap);
  assert.equal(ui.nodes[0].props.style.backgroundColor, undefined);
  for (const section of sections) {
    const [card, caption] = section.props.children;
    assert.equal(caption, null);
    assert.equal(card.props.style.backgroundColor, surfaceMuted);
    assert.ok(card.props.style.borderRadius > 0);
    assert.equal(card.props.style.borderBottomWidth, undefined);
    assert.equal(card.props.style.justifyContent, "center");
  }
  const contains = (node, type) =>
    Array.isArray(node)
      ? node.some((n) => contains(n, type))
      : node?.type === type || Boolean(node?.props && contains(node.props.children, type));
  assert.equal(contains(sections[0], "EntryInstallmentSelector"), true);
  assert.equal(contains(sections[0], "InstallmentPickerModal"), true);
  assert.equal(contains(sections[1], "EntryTargetMemberSelector"), true);
  assert.equal(contains(sections[2], "EntryPhotoAttachmentField"), true);
  let trigger = ui.nodes.find((n) => n.type === "EntryInstallmentSelector");
  trigger.props.onSelectInstallmentMonths(3);
  assert.deepEqual(ui.updates, [["installmentMonths", 3]]);
  trigger.props.onRequestCustom();
  ui.render();
  trigger = ui.nodes.find((n) => n.type === "EntryInstallmentSelector");
  assert.equal(ui.nodes.find((n) => n.type === "InstallmentPickerModal").props.isOpen, true);
  ui.nodes.find((n) => n.type === "InstallmentPickerModal").props.onClose();
  ui.render();
  assert.equal(ui.nodes.find((n) => n.type === "InstallmentPickerModal").props.isOpen, false);
});

test("installments move payment before the asset notice without moving the asset component", () => {
  const assets = { type: "Assets", props: {} };
  const ui = mount(false, undefined, { showDate: false, children: assets });
  const assetSlot = ui.nodes[0].props.children.indexOf(assets);
  const order = () =>
    ui.nodes
      .map((node) => node.type)
      .filter((type) =>
        ["Assets", "EntryInstallmentSelector", "EntryTargetMemberSelector"].includes(type),
      );
  assert.deepEqual(order(), ["Assets", "EntryInstallmentSelector", "EntryTargetMemberSelector"]);
  ui.draft.installmentMonths = 3;
  ui.render();
  assert.equal(ui.nodes[0].props.children.indexOf(assets), assetSlot);
  assert.deepEqual(order(), ["EntryInstallmentSelector", "Assets", "EntryTargetMemberSelector"]);
});

test("folded loan details keep only the hidden asset controls mounted", () => {
  const assets = { type: "Assets", props: {} };
  const ui = mount(false, undefined, { expanded: false, children: assets });
  ui.draft.categoryId = ui.load("src/constants/assetLink.ts").AssetLinkConfig.loanCategoryId;
  ui.render();
  assert.equal(ui.nodes[0].props.style.display, "none");
  assert.deepEqual(ui.nodes.slice(1), [assets]);
});

test("saved payment guidance sits below the card, aligned with its label like menu captions", () => {
  const ui = mount(true, undefined, { showDate: false });
  const { EntryComposerCopy } = ui.load("src/constants/entryComposer.ts");
  const menu = ui.load("src/constants/settingsGroupStyles.ts").getSettingsGroupStyles();
  const section = ui.nodes[0].props.children.filter(Boolean)[0];
  const [card, caption] = section.props.children;
  assert.equal(section.props.style.gap, menu.section.gap);
  assert.equal(caption.type, "Text");
  assert.equal(caption.props.children, EntryComposerCopy.paymentReadOnly);
  assert.equal(caption.props.style.paddingHorizontal, card.props.style.paddingHorizontal);
  assert.equal(caption.props.style.fontSize, menu.caption.fontSize);
  assert.equal(caption.props.style.lineHeight, menu.caption.lineHeight);
  assert.equal(caption.props.style.color, menu.caption.color);
  assert.equal(caption.props.lineBreakStrategyIOS, "hangul-word");
  assert.equal(
    ui.nodes.filter((node) => node.props.children === EntryComposerCopy.paymentReadOnly).length,
    1,
  );
});

test("a personal loan hides payment and member rows and ends with the photo controls", () => {
  const ui = mount(false, undefined, { showDate: false });
  ui.members.pop();
  ui.draft.categoryId = modules()("src/constants/assetLink.ts").AssetLinkConfig.loanCategoryId;
  ui.draft.photoAttachments = [{ id: "saved" }, { uri: "local" }];
  ui.render();
  const rows = ui.nodes[0].props.children.filter(Boolean);
  assert.equal(rows.length, 1);
  const [card, caption] = rows[0].props.children;
  const photos = card.props.children;
  assert.equal(photos.type, "EntryPhotoAttachmentField");
  assert.equal(caption, null);
  photos.props.onRemoveAttachment("local");
  assert.deepEqual(ui.draft.photoAttachments, [{ id: "saved" }]);
});

test("saved installment opens explicit conversion without mutating draft months", () => {
  let opened = false;
  const ui = mount(true, () => {
    opened = true;
  });
  assert.equal(
    ui.nodes.some((node) => node.type === "EntryInstallmentSelector"),
    false,
  );
  const { EntryComposerCopy } = ui.load("src/constants/entryComposer.ts");
  assert.equal(
    ui.nodes.some((node) => node.props.children === EntryComposerCopy.paymentReadOnly),
    false,
  );
  ui.nodes.find((node) => node.type === "ActionButton").props.onPress();
  assert.equal(opened, true);
  assert.deepEqual(ui.updates, []);
});
