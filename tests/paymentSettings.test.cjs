const assert = require("node:assert/strict");
const { test } = require("node:test");
const { native, loadSettings, renderTree, nodes } = require("./settingsViews.cjs");
const { hooks } = require("./annualReportHelpers.cjs");
const React = require("react"),
  h = hooks(),
  alerts = [],
  calls = [];
const load = loadSettings({
  "src/hooks/useAssetLinkOptions.ts": {
    useAssetLinkOptions: () => ({ portfolio: { assets: [] } }),
  },
  "src/components/AppMenu.tsx": { MenuView: "Menu" },
  "expo-crypto": { randomUUID: () => "test-id" },
  "react-native": {
    ...native,
    Linking: { openSettings: () => calls.push("settings") },
    Alert: { alert: (...args) => alerts.push(args) },
  },
  react: { ...React, ...h.react },
});
const { PaymentNotificationsScreen } = load("src/screens/PaymentNotificationsScreen.tsx");
const { buildAllMenuSections } = load("src/lib/menuItems.ts");
function screen(overrides = {}) {
  const settings = {
    recent: {},
    permissionState: "granted",
    enabled: false,
    bookName: "가족",
    connect: () => calls.push("connect"),
    disconnect: () => calls.push("disconnect"),
    ...overrides,
  };
  return h.render(() => nodes(renderTree(PaymentNotificationsScreen({ settings }))));
}
const press = (nodes, label) =>
  nodes
    .find((n) => n.type === "Pressable" && n.props.accessibilityLabel?.includes(label))
    .props.onPress();
const text = (nodes) =>
  nodes
    .filter((n) => n.type === "Text")
    .map((n) => n.props.children)
    .join(" ");

test("settings appear for supported builds only and show real delivery, review and revocation states", () => {
  const menu = (opts) =>
    buildAllMenuSections(opts)
      .flatMap((group) => group.items)
      .find((item) => item.targetScreen === "payment-notifications");
  assert.equal(menu(), undefined);
  assert.equal(menu({ showPayments: true }).description, undefined);
  const initial = screen();
  assert.ok(!text(initial).includes("연결됨"));
  assert.match(text(initial), /현대카드.*KB Pay/);
  press(initial, "단축어 추가하기");
  assert.deepEqual(calls, ["connect"]);
  assert.match(text(initial), /디지털온누리.*IBK기업은행.*KB스타뱅킹/);
  const receivedAt = Date.now();
  const excluded = screen({
    enabled: true,
    lastReceived: { ibk: receivedAt },
    lastExcluded: { ibk: receivedAt },
  });
  assert.match(text(excluded), /이전 알림/);
  assert.doesNotMatch(text(excluded), /건너뛰|입금·이체·취소/);
  assert.ok(
    !excluded.some(
      (n) => n.type === "Pressable" && n.props.accessibilityLabel?.includes("IBK기업은행"),
    ),
  );
  const waiting = screen({ enabled: true, lastReceived: {} });
  assert.match(text(waiting), /첫 거래 알림/);
  const active = screen({
    enabled: true,
    lastReceived: { kb: Date.now() },
    canReopen: true,
    recent: { kb: () => calls.push("latest") },
  });
  assert.doesNotMatch(text(active), /등록 대기|8,500원|동네카페/);
  assert.match(text(active), /방금 전/);
  assert.match(text(active), /등록 화면 열기/);
  assert.match(text(active), /입금은 수입으로, 보낸 돈은 지출로/);
  assert.match(text(active), /바로 등록/);
  press(active, "KB Pay");
  assert.equal(calls.at(-1), "latest");
  const blocked = screen({ enabled: true, permissionState: "denied" });
  assert.match(text(blocked), /배너/);
  press(blocked, "알뜰 알림 설정");
  assert.equal(calls.at(-1), "settings");
  const initialPermission = screen({
    permissionState: "default",
    requestNotifications: () => calls.push("permission"),
  });
  press(initialPermission, "알뜰 알림 허용하기");
  assert.equal(calls.at(-1), "permission");
  const switched = screen({ enabled: true, wrongBook: true });
  assert.doesNotMatch(text(switched), /동네카페|가족/);
  press(switched, "연동 해제");
  assert.equal(calls.length, 4);
  alerts.pop()[2][1].onPress();
  assert.equal(calls.at(-1), "disconnect");
});
