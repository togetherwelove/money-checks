const assert = require("node:assert/strict");
const { test } = require("node:test");
const { hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, native, nodes, renderTree } = require("./settingsViews.cjs");

const chatGpt = {
  campaignId: "chatgpt-plugin",
  title: "ChatGPT에 알뜰 가계부\n플러그인이 생겼어요",
  description: "알뜰 plus 회원은 채팅으로 내역을 기록하고 조회할 수 있어요.",
  example: "이번 달 총지출을 알려 줘.",
  path: "메뉴 → 계정 관리 → ChatGPT 연결",
  endsAt: null,
};

function launch(storage = new Map(), os = "ios", promotions = { launch_popup: chatGpt }, session) {
  const app = hooks();
  const errors = [];
  const toasts = [];
  const load = loadSettings({
    react: app.react,
    "react-native": { ...native, Platform: { OS: os }, Image: "Image", ScrollView: "Scroll" },
    "src/components/ComposerBlockingModal.tsx": { ComposerBlockingModal: "Modal" },
    "../../assets/app/icon.png": "app-icon",
    "src/lib/appStorage.ts": {
      appStorage: {
        getItem: (key) => storage.get(key),
        setItem: (key, value) => storage.set(key, value),
      },
    },
    "src/lib/logAppError.ts": { logAppError: (_, __, context) => errors.push(context.step) },
    "src/lib/nativeToast.ts": { showNativeToast: (message) => toasts.push(message) },
  });
  const { useLaunchNotice } = load("src/hooks/useLaunchNotice.tsx");
  const render = () => app.render(() => renderTree(useLaunchNotice(promotions, session)));
  const buttons = () => nodes(render()).filter((node) => node.props.accessibilityRole === "button");
  return {
    render,
    unmountNotice: app.unmount,
    errors,
    toasts,
    buttons,
    press(label) {
      const button = buttons().find((node) => node.props.accessibilityLabel === label);
      assert.ok(button, label);
      button.props.onPress();
    },
  };
}

test("switching audience cannot start another launch popup until the next run", () => {
  const session = { closed: false };
  const storage = new Map();
  const initial = launch(storage, "android", { launch_popup: chatGpt }, session);
  initial.render();
  initial.press("닫기");
  assert.equal(session.closed, true);
  assert.equal(launch(storage, "ios", { launch_popup: chatGpt }, session).render(), null);
  const connected = { closed: false };
  assert.equal(launch(storage, "ios", {}, connected).render(), null);
  assert.equal(launch(storage, "ios", { launch_popup: chatGpt }, connected).render(), null);
});

test("the launch popup introduces the Plus plugin with exactly two dismissal choices", () => {
  const app = launch();
  const tree = nodes(app.render());
  const text = tree
    .filter((node) => node.type === "Text")
    .map((node) => node.props.children)
    .join(" ");
  assert.match(text, /ChatGPT.*알뜰 가계부\s+플러그인/);
  assert.match(text, /알뜰 plus/);
  assert.match(text, /계정 관리 → ChatGPT 연결/);
  assert.deepEqual(
    app.buttons().map((node) => node.props.accessibilityLabel),
    ["다시 보지 않기", "닫기"],
  );
});

test("closing waits for native dismissal on iOS and only lasts until the next launch", () => {
  const storage = new Map();
  const app = launch(storage);
  app.press("닫기");
  const closing = app.render();
  assert.equal(closing.props.visible, false);
  closing.props.onDismiss();
  assert.equal(app.render(), null);
  assert.equal(storage.size, 0);
  assert.equal(launch(storage).render().props.visible, true);
});

test("switching screens during the iOS fade keeps the choice even without native onDismiss", () => {
  const storage = new Map();
  const app = launch(storage);
  app.press("다시 보지 않기");
  assert.equal(app.render().props.visible, false);
  app.unmountNotice();
  assert.equal(app.render(), null);
  assert.equal(launch(storage).render(), null);
});

test("Android back closes for now, while opting out persists without changing the tutorial", () => {
  const storage = new Map([["money-checks.tutorial.v1.calendar", "true"]]);
  const app = launch(storage, "android");
  app.render().props.onRequestClose();
  assert.equal(app.render(), null);
  assert.equal(storage.size, 1);
  const next = launch(storage, "android");
  next.press("다시 보지 않기");
  assert.equal(next.render(), null);
  assert.equal(launch(storage, "android").render(), null);
  assert.equal(storage.get("money-checks.tutorial.v1.calendar"), "true");
});

test("a failed preference read or write never blocks calendar access", () => {
  const unavailable = () => {
    throw new Error("storage unavailable");
  };
  const failedRead = launch({ get: unavailable });
  assert.equal(failedRead.render(), null);
  assert.deepEqual(failedRead.errors, ["read"]);
  const failedWrite = launch({ get: () => null, set: unavailable }, "android");
  failedWrite.press("다시 보지 않기");
  assert.equal(failedWrite.render(), null);
  assert.deepEqual(failedWrite.errors, ["save"]);
  assert.match(failedWrite.toasts[0], /저장하지 못해/);
});

test("a retired campaign stays hidden and the 1.2.9 opt-out only applies to that campaign", () => {
  const storage = new Map([["money-checks.chatgpt-plugin.hidden", "true"]]);
  assert.equal(launch(storage).render(), null);
  assert.equal(launch(new Map(), "android", {}).render(), null);
  const next = {
    launch_popup: { campaignId: "new-year", title: "새해 소식", description: "새로운 안내" },
  };
  const app = launch(storage, "android", next);
  const tree = nodes(app.render());
  assert.ok(tree.some((n) => n.props.children === "새해 소식"));
  assert.ok(!tree.some((n) => n.props.name === "message-circle"));
  assert.equal(tree.filter((n) => n.type === "Text" && !n.props.children).length, 0);
  app.press("다시 보지 않기");
  next.launch_popup.title = "문구만 수정";
  assert.equal(launch(storage, "android", next).render(), null);
  assert.equal(storage.get("money-checks.chatgpt-plugin.hidden"), "true");
});
