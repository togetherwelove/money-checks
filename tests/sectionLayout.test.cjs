const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, nodes, renderTree } = require("./settingsViews.cjs");

const styleOf = (node) => Object.assign({}, ...[node.props.style].flat(Infinity));

test("section headings align with their content without inheriting a card or grid inset", () => {
  const state = hooks();
  const load = loadSettings({
    react: { ...require("react"), ...state.react },
    "src/lib/appStorage.ts": { appStorage: { getItem: () => null } },
    "src/hooks/useCustomCategories.ts": { useCustomCategories: () => ({}) },
    "src/hooks/useVisibleCategories.ts": { useVisibleCategories: (items) => items },
    "src/components/categorySelector/CategoryEditor.tsx": { CategoryEditor: "Editor" },
    "src/components/categorySelector/CategoryManageTile.tsx": { CategoryManageTile: "Tile" },
    "src/components/categorySelector/confirmCategoryDeletion.ts": {},
  });
  const { SectionLayout } = load("src/constants/layout.ts");
  const { getAssetStyles } = load("src/constants/assetStyles.ts");
  const { EntryComposerUi } = load("src/constants/entryComposer.ts");
  const { getSettingsGroupStyles } = load("src/constants/settingsGroupStyles.ts");
  const { getAllEntriesFilterStyles } = load("src/constants/allEntriesFilterStyles.ts");
  const { MemberAssetList } = load("src/components/assets/MemberAssetList.tsx");
  const { CategorySelector } = load("src/components/CategorySelector.tsx");
  const { SettingsGroup } = load("src/components/appSettings/SettingsGroup.tsx");
  const settings = getSettingsGroupStyles();
  const filters = getAllEntriesFilterStyles();
  for (const inset of [
    getAssetStyles().content.paddingHorizontal,
    EntryComposerUi.sheetPadding,
    settings.page.paddingHorizontal,
  ]) {
    assert.equal(inset, SectionLayout.horizontalPadding);
  }
  assert.equal(filters.section.gap, SectionLayout.titleGap);
  assert.deepEqual(filters.heading, settings.headingRow);

  function checkSection(section, text) {
    const [heading, content] = section.props.children.filter(Boolean);
    const label = nodes(heading).find((node) => node.props.accessibilityRole === "header");
    assert.equal(label.props.children, text);
    assert.equal(styleOf(section).gap, SectionLayout.titleGap);
    assert.equal(styleOf(content).marginTop ?? 0, 0);
    for (const node of [section, heading, label]) {
      const style = styleOf(node);
      assert.equal(style.marginHorizontal ?? 0, 0);
      assert.equal(style.paddingHorizontal ?? 0, 0);
    }
  }

  const otherName = "함께 기록하는 구성원";
  const assets = ["other", "me"].map((id) => ({ id, user_id: id, kind: "cash", name: id }));
  const members = renderTree(
    MemberAssetList({
      portfolio: { assets, valuations: [] },
      members: [{ userId: "other", displayName: otherName }],
      userId: "me",
    }),
  );
  checkSection(members.props.children[0], "내 자산");
  checkSection(members.props.children[1], otherName);
  checkSection(renderTree(SettingsGroup({ title: "가입 신청" })), "가입 신청");
  for (const hint of [undefined, "분류를 선택해 주세요."]) {
    const grid = state.render(() =>
      renderTree(
        CategorySelector({
          title: "분류",
          hint,
          userId: "me",
          entryType: "expense",
          categories: [],
        }),
      ),
    );
    checkSection(grid, "분류");
    const prompt = nodes(grid).find((node) => node.props.accessibilityLiveRegion === "polite");
    assert.equal(prompt?.props.children, hint);
  }
  state.unmount();
});
