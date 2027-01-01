const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, native, nodes, renderTree } = require("./settingsViews.cjs");

const tick = () => new Promise(setImmediate);
function sheet(connection, { clipboardError = false, urlError = false, guides } = {}) {
  const state = hooks();
  const actions = [];
  const load = loadSettings({
    react: { ...require("react"), ...state.react },
    ...(guides && { "src/contexts/AppGuides.ts": { useAppGuides: () => guides } }),
    "react-native": {
      ...native,
      ScrollView: "Scroll",
      ActivityIndicator: "Spinner",
      Linking: {
        async openURL(url) {
          actions.push(url);
          if (urlError) throw Error("unavailable");
        },
      },
    },
    "expo-clipboard": {
      async setStringAsync(value) {
        if (clipboardError) throw Error("unavailable");
        actions.push(value);
        return true;
      },
    },
    "src/lib/nativeToast.ts": { showNativeToast: (message) => actions.push(message) },
  });
  const { ChatGptCopy: copy, ChatGptPlugin: plugin } = load("src/constants/chatGptConnection.ts");
  const { ChatGptConnectionScreen } = load("src/screens/ChatGptConnectionScreen.tsx");
  const render = () =>
    state.render(() =>
      nodes(
        renderTree(
          ChatGptConnectionScreen({
            connection,
            onOpenPlus: () => actions.push("plus"),
            onRefresh: () => actions.push("refresh"),
          }),
        ),
      ),
    );
  const has = (text) => render().some((n) => n.type === "Text" && n.props.children === text);
  const button = (label) =>
    render().find((n) => n.type === "Pressable" && n.props.accessibilityLabel === label);
  return { actions, render, has, button, copy, plugin };
}

test("live guides change only help text and examples allowed by actual book permissions", () => {
  const { resolveGuides } = loadSettings()("src/lib/operations/guides.ts");
  const item = (section, body, item_key = section) => ({
    kind: "chatgpt",
    section,
    item_key,
    enabled: true,
    body,
    title: null,
  });
  const guides = resolveGuides([
    item("status", "연결을 다시 확인해요", "reconnect"),
    item("step", "알뜰을 선택하세요"),
    item("verify", "연결 확인 예시를 쓰세요"),
    item("query", "월별 합계를 알려 줘"),
    item("entry", "오늘 지출을 추가해 줘"),
    { ...item("help", "보이지 않는 설명"), enabled: false },
  ]);
  const before = sheet({ status: "reconnect" }, { guides });
  assert.ok(before.has("연결을 다시 확인해요"));
  assert.ok(before.has("알뜰을 선택하세요"));
  assert.ok(before.has(before.copy.sharedBookNotice));
  assert.ok(!before.has(before.copy.help));
  for (const canWrite of [true, false]) {
    const ui = sheet(
      { status: "connected", bookName: "공유", canManage: false, canWrite },
      { guides },
    );
    assert.ok(ui.has("연결 확인 예시를 쓰세요"));
    assert.ok(ui.has("월별 합계를 알려 줘"));
    assert.equal(ui.has("오늘 지출을 추가해 줘"), canWrite);
  }
});

test("iOS renders the chain link and refresh symbols in the ChatGPT status row", () => {
  const load = loadSettings(
    {
      "src/components/AppIcons.ios.tsx": undefined,
      "expo-symbols": { SymbolView: "Symbol" },
      "react-native": {
        ...native,
        StyleSheet: { ...native.StyleSheet, flatten: (style) => style },
      },
    },
    "ios",
  );
  const { ChatGptConnectionStatus } = load(
    "src/components/accountScreen/ChatGptConnectionStatus.tsx",
  );
  const connection = { status: "connected", bookName: "가계부", canWrite: true, canManage: true };
  const row = renderTree(ChatGptConnectionStatus({ connection, onRefresh() {} }));
  const symbols = nodes(row).filter((node) => node.type === "Symbol");
  assert.deepEqual(
    symbols.map((node) => node.props.name),
    ["link", "arrow.clockwise", "chevron.right"],
  );
});

test("detail permissions show the real selection and open only the first-party connection manager", async () => {
  for (const [canUseAssets, canUseMembers, selection] of [
    [false, false, "none"],
    [true, false, "assets"],
    [false, true, "members"],
    [true, true, "all"],
  ]) {
    const { copy, plugin, has, button, actions } = sheet({
      status: "connected",
      bookName: "가계부",
      canWrite: true,
      canManage: false,
      canUseAssets,
      canUseMembers,
    });
    assert.ok(has(copy.detailAccess[selection]));
    button(copy.manageDetails).props.onPress();
    await tick();
    assert.deepEqual(actions, [plugin.manageUrl]);
  }
  const free = sheet({ status: "free" });
  assert.equal(free.button(free.copy.manageDetails), undefined);
});

test("free preview returns to Plus and never starts OAuth or copies a prompt", () => {
  const { copy, button, has, actions } = sheet({ status: "free" });
  assert.ok(copy.steps.every(has));
  assert.ok(has(copy.sharedBookNotice));
  assert.ok(has(copy.description.free));
  assert.ok(!button(copy.connect) && !button(copy.refresh) && !has(copy.examples));
  button(copy.openPlus).props.onPress();
  assert.deepEqual(actions, ["plus"]);
});

test("install and reconnect open only the public plugin listing and allow manual refresh and help", async () => {
  for (const status of ["disconnected", "reconnect"]) {
    const { button, has, actions, copy, plugin } = sheet({ status });
    assert.ok(has(copy.app) && has(copy.service) && has(copy.guide));
    assert.ok(has(copy.status[status]));
    assert.ok(copy.steps.every(has));
    assert.equal(has(copy.troubleshooting), false);
    button(copy.help).props.onPress();
    assert.ok(has(copy.troubleshooting));
    assert.equal(button(copy.help).props.accessibilityState.expanded, true);
    button(copy.connect).props.onPress();
    await tick();
    assert.equal(
      plugin.url,
      "https://chatgpt.com/plugins/plugin_asdk_app_6b023e76b7a88191bb0b15257c43a0c5",
    );
    assert.equal(has(copy.status.connected), false);
    button(copy.refresh).props.onPress();
    assert.deepEqual(actions, [plugin.url, "refresh"]);
  }
});

test("checking and request failure stay distinct from disconnection, retry and link failure work", async () => {
  const pending = sheet({ status: "checking" });
  assert.ok(pending.render().some((n) => n.type === "Spinner"));
  assert.equal(pending.has(pending.copy.status.disconnected), false);
  const { button, actions, copy, plugin, has } = sheet({ status: "error" }, { urlError: true });
  assert.ok(has(copy.description.error));
  assert.equal(has(copy.status.disconnected), false);
  button(copy.retry).props.onPress();
  button(copy.open).props.onPress();
  await tick();
  assert.equal(actions[0], "refresh");
  assert.equal(actions[1], plugin.url);
  assert.ok(actions[2]);
});

test("the sheet reflects actual book permissions, and copying an example never opens ChatGPT or writes entries", async () => {
  for (const canWrite of [true, false]) {
    const { copy, has, button, actions } = sheet({
      status: "connected",
      bookName: "함께 쓰는 가계부",
      canWrite,
      canManage: !canWrite,
    });
    assert.ok(has("함께 쓰는 가계부"));
    assert.ok(has(copy.app) && has(copy.service) && !has(copy.guide));
    assert.ok(has(canWrite ? "조회 · 등록" : "조회 · 내 내역 수정·삭제"));
    assert.equal(has(copy.entry), canWrite);
    assert.ok(copy.queries.every(has));
    const label = `${copy.copy}, ${copy.check}`;
    button(label).props.onPress();
    await tick();
    assert.deepEqual(actions, [copy.check]);
    assert.equal(button(label).props.accessibilityValue.text, copy.copied);
  }
});

test("clipboard failure has visible feedback", async () => {
  const { copy, has, button, actions } = sheet(
    { status: "connected", bookName: "가계부", canWrite: false, canManage: false },
    { clipboardError: true },
  );
  button(`${copy.copy}, ${copy.check}`).props.onPress();
  await tick();
  assert.ok(has(copy.copyFailed));
  assert.deepEqual(actions, []);
});
