const test = require("node:test");
const assert = require("node:assert/strict");
const { hooks } = require("./annualReportHelpers.cjs");

const { loadSettings, nodes, renderTree } = require("./settingsViews.cjs");

test("asset list puts shared assets first, sorts names across kinds and opens the selected asset", () => {
  const load = loadSettings();
  const { getSettingsGroupStyles } = load("src/constants/settingsGroupStyles.ts");
  const styles = getSettingsGroupStyles();
  const { AssetList } = load("src/components/assets/AssetList.tsx");
  const assets = [
    { id: "private", name: "A", kind: "cash", is_shared: false, current_balance: 12345 },
    { id: "shared-z", name: "Z", kind: "loan", is_shared: true, current_balance: 200 },
    { id: "shared-b", name: "B", kind: "property", is_shared: true },
    { id: "deleted", name: "Deleted", kind: "stock", is_shared: true, deleted_on: "2026-01-01" },
  ];
  let selected;
  const tree = renderTree(
    AssetList({
      portfolio: { assets, valuations: [] },
      onSelect: (asset) => {
        selected = asset;
      },
    }),
  );
  const cards = nodes(tree).filter((node) => node.type === "Pressable");
  assert.equal(nodes(tree).filter((node) => node.props.style === styles.card).length, 1);
  assert.equal(nodes(tree).filter((node) => node.props.style === styles.divider).length, 2);
  assert.deepEqual(
    cards.map((card) => card.props.accessibilityLabel.split(" ")[0]),
    ["B", "Z", "A"],
  );
  assert.equal(cards.length, 3);
  const debtTexts = nodes(cards[1]).filter((node) => node.type === "Text");
  const color = (node) => Object.assign({}, ...node.props.style.flat(Infinity)).color;
  const colors = load("src/constants/colors.ts").getAppColors();
  assert.equal(debtTexts[0].props.children, "Z");
  assert.match(debtTexts[1].props.children, /200/);
  assert.equal(color(debtTexts[0]), colors.text);
  assert.equal(color(debtTexts[1]), colors.expense);
  const cashTexts = nodes(cards[2]).filter((node) => node.type === "Text");
  assert.equal(color(cashTexts[1]), colors.text);
  assert.equal(cashTexts.length, 2);
  assert.match(cards[2].props.accessibilityValue.text, /현금·저축/);
  assert.equal(cashTexts[0].props.children, "A");
  assert.match(cashTexts[1].props.children, /12,345/);
  assert.ok(cards[2].props.accessibilityValue.text.includes(cashTexts[1].props.children));
  const chevron = nodes(cards[2]).find((node) => node.props.name === "chevron-right");
  assert.equal(chevron.props.size, 18);
  assert.match(cards[2].props.accessibilityValue.text, /12,345/);
  assert.equal(
    nodes(tree).some((node) => node.props.accessibilityRole === "header"),
    false,
  );
  cards[0].props.onPress();
  assert.equal(selected.id, "shared-b");
});

test("asset filters, selection and the editor share one form sheet with a stable header", () => {
  const state = hooks();
  let loading = false;
  let error = null;
  const { jsx } = require("react/jsx-runtime");
  const portfolio = {
    assets: [
      { id: "cash", name: "지갑", note: "", user_id: "me", kind: "cash", current_balance: 300 },
      { id: "loan", name: "대출", user_id: "me", kind: "loan", current_balance: 100 },
      {
        id: "shared",
        name: "공유",
        user_id: "other",
        kind: "cash",
        current_balance: 500,
        is_shared: true,
      },
    ],
    valuations: [{ asset_id: "cash", details: { amount: "200" }, amount: 200 }],
  };
  const headerOptions = { headerShown: true };
  const setHeaderOptions = (options) => {
    Object.assign(headerOptions, options);
    assert.equal(headerOptions.headerShown, true, "hiding the form sheet header remounts iOS");
  };
  const navigation = { setOptions: setHeaderOptions };
  const load = loadSettings({
    react: { ...require("react"), ...state.react, useLayoutEffect: state.react.useEffect },
    "@react-navigation/native": { useNavigation: () => navigation, usePreventRemove() {} },
    "react-native-safe-area-context": { SafeAreaView: "SafeArea" },
    "src/lib/personalAssets.ts": {},
    "src/components/assets/AssetDraftFields.tsx": { AssetDraftFields: "Fields" },
    "src/hooks/usePersonalAssets.ts": {
      usePersonalAssets: () => ({
        portfolio,
        members: [{ userId: "me" }, { userId: "other" }],
        loading,
        error,
      }),
    },
  });
  const { AssetsScreen } = load("src/screens/AssetsScreen.tsx");
  const { AssetCopy } = load("src/constants/assets.ts");
  const { formatAssetAmount } = load("src/utils/assets.ts");
  const { MemberAssetList } = load("src/components/assets/MemberAssetList.tsx");
  const { AssetEditorSheet } = load("src/components/assets/AssetEditorSheet.tsx");
  let closed = 0;
  const onClose = () => closed++;
  const tutorial = jsx("Tutorial", {});
  const screen = () =>
    AssetsScreen({ bookId: "book", userId: "me", setHeaderOptions, onClose, tutorial });
  const read = () => nodes(state.render(screen));
  const amounts = (tree) =>
    tree.filter((node) => node.type === "Text").map((node) => node.props.children);
  const ownedIds = (tree) =>
    tree
      .find((node) => node.type === MemberAssetList)
      .props.portfolio.assets.map((asset) => asset.id);
  const assetSwitch = (tree) => tree.find((node) => node.type === "Switch").props;

  loading = true;
  assert.equal(read().includes(tutorial), false);
  loading = false;
  error = "offline";
  assert.equal(read().includes(tutorial), false);
  error = null;
  let tree = read();
  assert.ok(tree.includes(tutorial));
  assert.ok(amounts(tree).includes(formatAssetAmount(700)));
  assert.deepEqual(ownedIds(tree), ["cash", "loan", "shared"]);
  assert.equal(assetSwitch(tree).accessibilityLabel, AssetCopy.showMine);
  assert.equal(assetSwitch(tree).value, false);
  assetSwitch(tree).onValueChange(true);
  tree = read();
  assert.equal(assetSwitch(tree).value, true);
  assert.ok(amounts(tree).includes(formatAssetAmount(200)));
  assert.deepEqual(ownedIds(tree), ["cash", "loan"]);
  assetSwitch(tree).onValueChange(false);
  assert.deepEqual(ownedIds(read()), ["cash", "loan", "shared"]);

  assert.equal(headerOptions.unstable_headerRightItems()[0].onPress, onClose);
  const headerButton = () => headerOptions.unstable_headerLeftItems({})[0];
  loading = true;
  const refreshing = read();
  assert.deepEqual(ownedIds(refreshing), ["cash", "loan", "shared"]);
  assert.equal(refreshing.find((node) => node.type === MemberAssetList).props.onSelect, undefined);
  assert.equal(headerButton().disabled, true);
  headerButton().onPress();
  assert.equal(
    read().some((node) => node.type === AssetEditorSheet),
    false,
  );
  loading = false;
  assert.equal(
    typeof read().find((node) => node.type === MemberAssetList).props.onSelect,
    "function",
  );
  assert.equal(amounts(read()).includes(AssetCopy.add), false);
  assert.equal(headerButton().label, AssetCopy.add);
  const textColor = load("src/constants/colors.ts").getAppColors().text;
  assert.equal(headerButton().tintColor, textColor);
  assert.equal(headerOptions.headerLeft().props.children.props.style.color, textColor);
  assert.equal(headerButton().disabled, false);
  headerButton().onPress();
  const added = read().find((node) => node.type === AssetEditorSheet);
  assert.equal(read().includes(tutorial), false);
  assert.equal(added.props.asset, null);
  assert.equal(headerOptions.headerShown, true);
  assert.equal(
    read().some((node) => node.type === MemberAssetList),
    false,
  );
  added.props.onClose();
  assert.ok(read().includes(tutorial));
  const list = read().find((node) => node.type === MemberAssetList);
  assert.equal(headerOptions.headerShown, true);
  assert.equal(headerOptions.gestureEnabled, true);
  const rows = nodes(renderTree(list)).filter((node) => node.type === "Pressable");
  rows.find((row) => row.props.accessibilityLabel.startsWith("지갑")).props.onPress();
  const editing = read().find((node) => node.type === AssetEditorSheet);
  assert.equal(editing.props.asset.id, "cash");
  assert.equal(editing.props.currentAmount, 300);
  const fields = nodes(state.render(() => renderTree(screen()))).find(
    (node) => node.type === "Fields",
  );
  assert.equal(fields.props.draft.name, "지갑");
  assert.equal(fields.props.draft.amount, "300");
  assert.equal(headerOptions.headerTitle().props.title, AssetCopy.edit);
  assert.equal(headerOptions.gestureEnabled, false);
  assert.equal(headerOptions.unstable_headerRightItems()[0].label, AssetCopy.save);
  headerButton().onPress();
  assert.deepEqual(ownedIds(read()), ["cash", "loan", "shared"]);
  assert.equal(headerOptions.headerTitle().props.title, AssetCopy.title);
  assert.equal(headerButton().label, AssetCopy.add);
  assert.equal(headerOptions.gestureEnabled, true);
  assert.equal(closed, 0);
  headerOptions.headerRight().props.onPress();
  assert.equal(closed, 1);
  state.unmount();
});
