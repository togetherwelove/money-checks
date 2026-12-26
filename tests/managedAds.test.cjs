const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const placement = "annual-report-download";
const row = { placement, enabled: true, cooldown_seconds: 45, entry_interval: 10 };

function managed() {
  const state = hooks();
  let show = async () => true;
  const calls = [];
  const load = modules({
    react: { ...state.react, useLayoutEffect: state.react.useEffect },
    "./useAppAds": {
      useAppAds: (enabled, loading, preload) => ({ showsAdMobAds: enabled && !loading, preload }),
    },
    "../lib/ads/interstitialAd": {
      showInterstitialAd: (slot, options) => {
        calls.push({ slot, options });
        return show();
      },
    },
    "../lib/logAppError": { logAppError() {} },
  });
  const { useManagedAds } = load("src/hooks/useManagedAds.ts");
  const { parseAdPolicies } = load("src/lib/operations/adRules.ts");
  const render = (rows, free = true, loading = false) =>
    state.render(() => useManagedAds(free, loading, rows && parseAdPolicies(rows)));
  return {
    render,
    calls,
    load,
    unmount: state.unmount,
    setShow(fn) {
      show = fn;
    },
  };
}

test("ad placements fail closed for Plus, pending, unavailable, disabled and invalid settings", async () => {
  const ui = managed();
  for (const settings of [
    [undefined],
    [[], true],
    [[row], false],
    [[row], true, true],
    [[{ ...row, enabled: false }]],
    [[{ ...row, cooldown_seconds: -1 }]],
    [[{ ...row, placement: "unknown" }]],
  ]) {
    const ads = ui.render(...settings);
    assert.equal(ads.showsAdMobAds, false);
    assert.equal(ads.preload, false);
    await ads.presentAd(placement);
  }
  const banner = ui.render([{ ...row, placement: "calendar-banner" }]);
  assert.ok(banner.active["calendar-banner"]);
  assert.equal(banner.active["chart-banner"], undefined);
  assert.equal(banner.preload, false);
  await banner.presentAd(placement);
  assert.equal(ui.calls.length, 0);
});

test("presentation rechecks the latest policy, tolerates SDK failure, and only counts a shown ad", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-22T00:00Z") });
  const ui = managed();
  const { presentAd } = ui.render([row]);
  ui.setShow(async () => {
    throw Error("offline");
  });
  await presentAd(placement);
  ui.setShow(async () => false);
  await presentAd(placement);
  ui.setShow(async () => true);
  await presentAd(placement);
  await presentAd(placement);
  assert.equal(ui.calls.length, 3);
  assert.equal(ui.calls[0].options.waitForLoad, false);
  t.mock.timers.tick(row.cooldown_seconds * 1000);
  await presentAd(placement);
  assert.equal(ui.calls.length, 4);
  ui.render([{ ...row, placement: "share-code-copy" }]);
  await presentAd("share-code-copy");
  const { options } = ui.calls.at(-1);
  assert.equal(options.waitForLoad, true);
  ui.render([]);
  assert.equal(options.canDisplay(), false);
  ui.unmount();
  await presentAd(placement);
  assert.equal(ui.calls.length, 5);
});

test("native interval keeps all entries and avoids an orphan ad at the end", () => {
  const { load } = managed();
  const { buildAllEntriesFeedItems } = load("src/lib/allEntriesFeedItems.ts");
  const entries = Array.from({ length: 12 }, (_, i) => ({ id: String(i) }));
  const result = buildAllEntriesFeedItems(entries, 4);
  assert.deepEqual(
    Array.from(
      result.filter((i) => i.type === "entry"),
      (i) => i.entry,
    ),
    entries,
  );
  assert.deepEqual(
    Array.from(
      result.filter((i) => i.type === "native-ad"),
      (i) => i.key,
    ),
    ["native-ad-4", "native-ad-8"],
  );
});
