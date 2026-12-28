const { test } = require("node:test");
const assert = require("node:assert/strict");
const { modules, hooks } = require("./annualReportHelpers.cjs");
const flush = () => new Promise(setImmediate);

test("account Plus survives inactive store events and failed store loads, without leaking to another user", async (t) => {
  const h = hooks();
  t.after(() => h.unmount());
  let listener,
    foreground,
    serverCalls = 0,
    offline = false,
    grant = true,
    failStore = false;
  const empty = {
    tier: "free",
    billing: "none",
    hasAvailablePlusPackage: true,
    plusPriceLabel: "offer",
  };
  const load = modules({
    react: h.react,
    "react-native": {
      AppState: {
        addEventListener: (_, fn) => {
          foreground = fn;
          return { remove() {} };
        },
      },
    },
    "../lib/logAppError": { logAppError() {} },
    "../lib/subscription/subscriptionClient": {
      configureSubscriptionClient: async () => {},
      addSubscriptionTierListener: (cb) => {
        listener = cb;
        return () => {};
      },
      loadSubscriptionSnapshot: async () => {
        if (failStore) throw new Error("store offline");
        return empty;
      },
    },
    "../lib/subscription/syncRevenueCatSubscription": {
      syncRevenueCatSubscriptionTier: async () => {
        serverCalls++;
        if (offline) throw new Error("server offline");
        return { tier: grant ? "plus" : "free", permanent: grant };
      },
    },
  });
  const { useSubscriptionPlan } = load("src/hooks/useSubscriptionPlan.ts");
  let account = "first";
  const render = () => h.render(() => useSubscriptionPlan(account));
  render();
  await flush();
  assert.equal(render().billing, "permanent");
  listener(empty);
  await flush();
  assert.equal(serverCalls, 2);
  assert.equal(render().isPlusActive, true);
  foreground("active");
  await flush();
  assert.equal(serverCalls, 2, "quickly returning from a picker should reuse the current result");
  failStore = true;
  render().retry();
  await flush();
  assert.equal(serverCalls, 3);
  assert.equal(render().billing, "permanent");
  offline = true;
  listener(empty);
  await flush();
  assert.equal(render().isPlusActive, true);
  account = "second";
  assert.equal(render().isPlusActive, false);
  await flush();
  assert.equal(render().billing, "unverified");
  assert.equal(render().isLoading, false);
  grant = false;
  offline = false;
  failStore = false;
  render().retry();
  await flush();
  assert.equal(render().billing, "none");
});

test("a restore coalesces store callbacks and app focus, and a failed server check is not a false negative", async (t) => {
  const host = hooks();
  t.after(() => host.unmount());
  let listener,
    active,
    calls = 0,
    grant = false,
    offline = false;
  const free = {
    tier: "free",
    billing: "none",
    hasAvailablePlusPackage: true,
    plusPriceLabel: "offer",
  };
  const load = modules({
    react: host.react,
    "react-native": {
      AppState: {
        addEventListener: (_, cb) => {
          active = cb;
          return { remove() {} };
        },
      },
    },
    "../lib/logAppError": { logAppError() {} },
    "../lib/subscription/subscriptionClient": {
      configureSubscriptionClient: async () => {},
      loadSubscriptionSnapshot: async () => free,
      addSubscriptionTierListener: (cb) => {
        listener = cb;
        return () => {};
      },
      restoreSubscriptionPurchases: async () => {
        active("active");
        listener(free);
        return grant ? { ...free, tier: "plus", billing: "ending" } : free;
      },
    },
    "../lib/subscription/syncRevenueCatSubscription": {
      syncRevenueCatSubscriptionTier: async () => {
        calls++;
        return offline ? null : { tier: grant ? "plus" : "free", permanent: false };
      },
    },
  });
  const { useSubscriptionPlan } = load("src/hooks/useSubscriptionPlan.ts");
  const render = () => host.render(() => useSubscriptionPlan("me"));
  render();
  await flush();
  grant = true;
  assert.equal(await render().restorePurchases(), "plus");
  assert.equal(calls, 2);
  assert.equal(render().billing, "ending");
  grant = false;
  offline = true;
  await assert.rejects(render().restorePurchases(), /confirm subscription/);
  assert.equal(render().isPlusActive, true);
});
