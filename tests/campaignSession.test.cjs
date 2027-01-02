const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const { loadSettings, nodes, renderTree } = require("./settingsViews.cjs");

const row = {
  placement: "launch_popup",
  campaign_id: "chatgpt-plugin",
  title: "연결",
  description: "예시",
  enabled: true,
  starts_at: null,
  ends_at: null,
  audience: "all",
  frequency: "always",
  max_views: null,
  hide_if_connected: true,
};

function setup(data) {
  const load = modules();
  const { parseCampaigns } = load("src/lib/appPromotions.ts");
  const campaigns = parseCampaigns(data, "1.2.9");
  const { createCampaignSession } = load("src/lib/operations/campaignSession.ts");
  const { appStorage } = load("src/lib/appStorage.ts");
  const launch = (env = "production") => {
    const session = createCampaignSession(env);
    return (audience = "free", connected = false) => session.select(campaigns, audience, connected);
  };
  return { launch, appStorage };
}

test("1.2.11 retires only the ChatGPT launch popup for every audience", () => {
  const load = modules();
  const { parseCampaigns } = load("src/lib/appPromotions.ts");
  const { createCampaignSession } = load("src/lib/operations/campaignSession.ts");
  const placements = ["menu_banner", "plus_chatgpt", "service_notice"];
  const rows = [row, ...placements.map((placement) => ({ ...row, placement }))];
  assert.equal(parseCampaigns(rows, "1.2.10").length, rows.length);
  const campaigns = parseCampaigns(rows, "1.2.11");
  for (const audience of ["guest", "free", "plus"]) {
    const session = createCampaignSession("preview");
    assert.deepEqual(Object.keys(session.select(campaigns, audience, false)), placements);
  }
  const next = { ...row, campaign_id: "welcome" };
  assert.equal(parseCampaigns([row, next], "1.2.11")[0].campaignId, next.campaign_id);
});

test("campaign order, audience, connection, hidden choices and preview opt outs are independent", () => {
  const { launch, appStorage } = setup([
    { ...row, audience: "guest", campaign_id: "welcome" },
    row,
    { ...row, audience: "plus", campaign_id: "other", hide_if_connected: false },
  ]);
  assert.equal(launch()("guest").launch_popup.campaignId, "welcome");
  assert.equal(launch()("plus", true).launch_popup.campaignId, "other");
  assert.equal(launch()("plus", false).launch_popup.campaignId, "chatgpt-plugin");
  appStorage.setItem("money-checks.chatgpt-plugin.hidden", "true");
  assert.equal(launch()().launch_popup, undefined);
  assert.equal(launch()("plus").launch_popup.campaignId, "other");
  assert.equal(launch("preview")().launch_popup.campaignId, "chatgpt-plugin");
});

test("showing, not fetching, counts once per run, daily and total limits stay local to each placement", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-26T02:00Z") });
  const { launch } = setup([
    { ...row, frequency: "daily", max_views: 2 },
    { ...row, placement: "menu_banner", frequency: "once" },
  ]);
  assert.ok(launch()().launch_popup);
  const first = launch();
  first().launch_popup.onShown();
  first().launch_popup.onShown();
  assert.ok(first().launch_popup);
  const again = launch()();
  assert.equal(again.launch_popup, undefined);
  again.menu_banner.onShown();
  t.mock.timers.tick(86400000);
  const second = launch()();
  assert.equal(second.menu_banner, undefined);
  second.launch_popup.onShown();
  t.mock.timers.tick(86400000);
  assert.equal(launch()().launch_popup, undefined);
});

test("the launch decision waits for the correct tier and skips extra OAuth checks after opt-out", () => {
  const state = hooks();
  const checks = [];
  let status = "checking";
  const load = modules({
    react: state.react,
    "react/jsx-runtime": require("react/jsx-runtime"),
    "./useChatGptConnection": {
      useChatGptConnection: (_user, _screen, _tier, check) => {
        checks.push(check);
        return { connection: { status } };
      },
    },
    "src/components/LaunchNotice.tsx": { LaunchNotice: "Notice" },
    "src/lib/nativeToast.ts": {},
    "src/lib/logAppError.ts": {},
  });
  const { useAccountPromotions } = load("src/hooks/useAccountPromotions.ts");
  const { createCampaignSession } = load("src/lib/operations/campaignSession.ts");
  const { parseCampaigns } = load("src/lib/appPromotions.ts");
  const campaigns = parseCampaigns([row], "1.2.9");
  let campaignSession = createCampaignSession("production");
  const render = (isLoading = false, isPlusActive = true) =>
    state.render(() =>
      useAccountPromotions({
        userId: "example",
        screen: "calendar",
        subscription: { isLoading, isPlusActive },
        campaigns,
        campaignSession,
      }),
    );
  render(true);
  assert.equal(checks.at(-1), false);
  assert.equal(campaignSession.launchId, undefined);
  render();
  assert.equal(checks.at(-1), true);
  assert.equal(campaignSession.launchId, undefined);
  status = "connected";
  assert.equal(render().launchNotice, null);
  assert.equal(render().launchNotice, null);
  assert.equal(checks.at(-1), false);
  campaignSession = createCampaignSession("production");
  status = "error";
  assert.equal(render().launchNotice, null);
  status = "disconnected";
  campaignSession = createCampaignSession("production");
  assert.equal(render().launchNotice.type, "Notice");
  assert.equal(checks.at(-1), true);
  assert.equal(render(false, false).launchNotice.type, "Notice");
  assert.equal(checks.at(-1), false);
  load("src/lib/appStorage.ts").appStorage.setItem("money-checks.chatgpt-plugin.hidden", "true");
  campaignSession = createCampaignSession("production");
  assert.equal(render().launchNotice, null);
  assert.equal(checks.at(-1), false);
});

test("updates compare version components and link only to the compiled store URL", async () => {
  const { launch } = setup(
    ["1.2.8", "1.2.9", "1.2", "1.2.10"].map((latest_version) => ({
      ...row,
      placement: "update_prompt",
      latest_version,
      url: "https://invalid.example",
    })),
  );
  const result = launch()();
  assert.equal(result.update_prompt.latestVersion, "1.2.10");
  const state = hooks();
  const opened = [];
  const store = "https://apps.apple.com/app/id6762341315";
  const load = loadSettings({
    react: state.react,
    "src/contexts/AppPromotions.ts": { usePromotionCopy: () => result },
    "src/lib/operations/runtime.ts": { updateUrl: store },
    "src/lib/openExternalLink.ts": { openExternalLink: (url) => opened.push(url) },
  });
  const { AppNotices } = load("src/components/AppNotices.tsx");
  const render = () => state.render(() => nodes(renderTree(AppNotices())));
  const button = (role) =>
    render().find((n) => n.type === "Pressable" && n.props.accessibilityRole === role);
  button("link").props.onPress();
  assert.deepEqual(opened, [store]);
  button("button").props.onPress();
  assert.equal(button("link"), undefined);
});

test("development uses preview data and the store target is fixed to each platform", () => {
  for (const [os, channel, scope] of [
    ["android", "preview", "preview"],
    ["ios", null, "preview"],
    ["ios", "production", "production"],
  ]) {
    const load = modules({
      "src/lib/operations/runtime.ts": undefined,
      "expo-updates": { channel },
      "expo-constants": { expoConfig: { version: "1.2.9", extra: { appStoreId: "6762341315" } } },
      "react-native": { Platform: { OS: os } },
    });
    const runtime = load("src/lib/operations/runtime.ts");
    assert.equal(runtime.environment, scope);
    assert.equal(runtime.platform, os);
    assert.equal(runtime.version, "1.2.9");
    assert.equal(
      runtime.updateUrl,
      os === "ios"
        ? "https://apps.apple.com/app/id6762341315"
        : "https://play.google.com/store/apps/details?id=com.chanwook.moneychecks",
    );
  }
});
