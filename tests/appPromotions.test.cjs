const assert = require("node:assert/strict");
const { test } = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");
const { loadSettings, nodes, renderTree } = require("./settingsViews.cjs");

const menu = {
  placement: "menu_banner",
  campaign_id: "menu",
  frequency: "always",
  max_views: null,
  audience: "all",
  enabled: true,
  title: "알뜰 새 소식",
  description: "원격 안내",
  starts_at: null,
  ends_at: null,
};
const popup = { ...menu, placement: "launch_popup", campaign_id: "welcome" };

test("only active, known placements and display fields reach the app", () => {
  const load = modules({ "src/lib/supabase.ts": {} });
  const { parseCampaigns, selectPromotions } = load("src/lib/appPromotions.ts");
  const parsePromotions = (rows, time) =>
    selectPromotions(parseCampaigns(rows, "1.2.9", time), "guest", false, () => true);
  const now = Date.parse("2026-12-26T09:00:00+09:00");
  for (const change of [
    { enabled: false },
    { enabled: "true" },
    { starts_at: "invalid" },
    { ends_at: "invalid" },
    { starts_at: new Date(now + 1).toISOString() },
    { ends_at: new Date(now).toISOString() },
    { placement: "__proto__" },
    { title: "   " },
    { title: "가".repeat(81) },
    { description: null },
    { campaign_id: "some.other.key" },
    { campaign_id: "" },
  ]) {
    assert.equal(Object.keys(parsePromotions([{ ...popup, ...change }], now)).length, 0);
  }
  const fresh = parsePromotions(
    [
      { ...menu, starts_at: new Date(now).toISOString(), action: "purchase", price: "Free" },
      { ...popup, path: "   ", example: "예시", onPress: "external", url: "https://example.org" },
    ],
    now,
  );
  assert.equal(fresh.menu_banner.title, menu.title);
  assert.equal(fresh.launch_popup.example, "예시");
  assert.equal(fresh.launch_popup.path, undefined);
  assert.ok(!("price" in fresh.menu_banner || "action" in fresh.menu_banner));
  assert.ok(!("url" in fresh.launch_popup || "onPress" in fresh.launch_popup));
});

function lifecycle(t, joined = true) {
  const app = hooks();
  const requests = [];
  let onChange;
  const state = {
    currentState: "active",
    addEventListener(_, callback) {
      onChange = callback;
      return {
        remove() {
          onChange = undefined;
        },
      };
    },
  };
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: Date.parse("2026-12-26T00:00:00Z") });
  let notify;
  let removed = 0;
  const revision = "11951356-9aaa-40d8-b420-b76344cf36d5";
  const supabase = {
    channel() {
      return {
        on(event, filter, callback) {
          assert.equal(event, "postgres_changes");
          assert.equal(filter.table, "app_settings_revision");
          assert.equal(filter.filter, "environment=eq.production");
          notify = callback;
          return this;
        },
        subscribe(callback) {
          if (joined) callback("SUBSCRIBED");
        },
      };
    },
    removeChannel() {
      removed++;
    },
    rpc(name, args) {
      return {
        abortSignal(signal) {
          return new Promise((resolve) => requests.push({ name, args, signal, resolve }));
        },
      };
    },
  };
  const load = modules({
    react: app.react,
    "react-native": { AppState: state },
    "src/lib/supabase.ts": { supabase },
  });
  const { useAppOperations } = load("src/hooks/useAppOperations.ts");
  const { PromotionConfig: config } = load("src/constants/appPromotions.ts");
  const read = () => {
    const { settings, campaignSession } = app.render(useAppOperations);
    return settings && campaignSession.select(settings.campaigns, "guest", false);
  };
  const settle = async (campaigns, error = null, request = requests.at(-1)) => {
    const data = campaigns && {
      revision,
      guides_revision: revision,
      server_time: new Date().toISOString(),
      next_change: campaigns.find((row) => row.ends_at)?.ends_at ?? null,
      campaigns,
      ads: [],
      guides: request.args.p_guides_revision ? null : [],
    };
    request.resolve({ data, error });
    await new Promise(setImmediate);
    return read();
  };
  assert.equal(read(), undefined);
  if (!joined) {
    assert.equal(requests.length, 0);
    t.mock.timers.tick(config.subscriptionWaitMs);
  }
  assert.equal(requests[0].name, config.rpc);
  assert.equal(requests[0].args.p_environment, "production");
  assert.equal(requests[0].args.p_guides_revision, null);
  t.after(app.unmount);
  return {
    requests,
    read,
    settle,
    config,
    revision,
    notify: (value) => notify({ new: { revision: value } }),
    removed: () => removed,
    change: (value) => onChange?.(value),
    unmount: app.unmount,
  };
}

test("blocked WebSockets do not delay the app indefinitely, and scheduled changes are polled", async (t) => {
  const { read, settle, config, requests } = lifecycle(t, false);
  await settle([menu]);
  assert.equal(read().menu_banner.title, menu.title);
  t.mock.timers.tick(config.refreshIntervalMs);
  assert.equal(requests.length, 2);
  await settle([]);
  assert.equal(read().menu_banner, undefined);
});

test("expired copy disappears while refreshing and later campaigns wait until relaunch", async (t) => {
  const { read, requests, settle, change, config } = lifecycle(t);
  const expiring = { ...menu, ends_at: new Date(Date.now() + 250).toISOString() };
  assert.equal((await settle([popup, expiring])).launch_popup.campaignId, "welcome");
  assert.equal(requests.length, 1);
  t.mock.timers.tick(250);
  assert.equal(read().menu_banner, undefined);
  assert.equal(requests.length, 2);
  const next = await settle([{ ...popup, campaign_id: "next" }, menu]);
  assert.equal(next.launch_popup, undefined);
  assert.equal(next.menu_banner.description, menu.description);
  change("background");
  t.mock.timers.tick(config.refreshIntervalMs);
  assert.equal(requests.length, 2);
  change("active");
  assert.equal(requests.length, 3);
  assert.equal(Object.keys(await settle([])).length, 0);
});

test("a timeout, slow response or backend failure cannot block the app or reopen a popup", async (t) => {
  const { requests, read, settle, config, change } = lifecycle(t);
  t.mock.timers.tick(config.requestTimeoutMs);
  assert.ok(requests[0].signal.aborted);
  assert.equal(Object.keys(read()).length, 0);
  assert.equal((await settle([popup])).launch_popup, undefined);
  change("background");
  t.mock.timers.tick(config.retryMs);
  change("active");
  assert.equal(Object.keys(await settle(null, { message: "offline" })).length, 0);
  t.mock.timers.tick(config.retryMs);
  const recovered = await settle([popup, menu]);
  assert.equal(recovered.menu_banner.title, menu.title);
  assert.equal(recovered.launch_popup, undefined);
});

test("backgrounding and unmount cancel all reads, timers and subscriptions", async (t) => {
  const { requests, settle, change, config, unmount, removed } = lifecycle(t);
  change("background");
  assert.ok(requests[0].signal.aborted);
  change("active");
  assert.equal(requests.length, 2);
  assert.equal(await settle([menu], null, requests[0]), undefined);
  unmount();
  assert.equal(removed(), 2);
  assert.ok(requests[1].signal.aborted);
  change("background");
  change("active");
  t.mock.timers.tick(config.refreshIntervalMs);
  assert.equal(requests.length, 2);
});

test("realtime coalesces revisions, refreshes removed promotions and reuses guide data", async (t) => {
  const { requests, notify, settle, revision, config } = lifecycle(t);
  await settle([popup, menu]);
  notify(revision);
  t.mock.timers.tick(config.revisionDebounceMs);
  assert.equal(requests.length, 1);
  notify("changed");
  notify("changed again");
  t.mock.timers.tick(config.revisionDebounceMs);
  assert.equal(requests.length, 2);
  assert.equal(requests[1].args.p_guides_revision, revision);
  notify("changed during fetch");
  assert.equal((await settle([])).launch_popup, undefined);
  t.mock.timers.tick(config.revisionDebounceMs);
  assert.equal(requests.length, 3);
  assert.equal((await settle([popup])).launch_popup, undefined);
});

test("the plain Plus entry remains operable for both plans without an advertising banner", () => {
  let promotions = { menu_banner: menu };
  const load = loadSettings({
    "src/contexts/AppPromotions.ts": { usePromotionCopy: () => promotions },
  });
  const { MenuSubscriptionCard } = load("src/components/appSettings/MenuSubscriptionCard.tsx");
  let opened = 0;
  const render = (isPlusActive) =>
    nodes(renderTree(MenuSubscriptionCard({ isPlusActive, onPress: () => opened++ })));
  assert.ok(render(false).some((n) => n.props.children === menu.title));
  promotions = {};
  for (const active of [true, false]) {
    const tree = render(active);
    assert.ok(!tree.some((n) => n.props.children === menu.title));
    assert.ok(tree.some((n) => n.props.children === (active ? "구독 관리" : "알뜰 plus")));
    tree.find((n) => n.type === "Pressable").props.onPress();
  }
  assert.equal(opened, 2);
});
