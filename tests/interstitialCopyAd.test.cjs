const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const flush = () => new Promise(setImmediate);

function setup(unitId = "test-unit") {
  const settings = { failLoad: false };
  const ads = [],
    errors = [];
  const events = { LOADED: "loaded", OPENED: "opened", CLOSED: "closed", ERROR: "error" };
  const load = modules({
    "react-native-google-mobile-ads": {
      AdEventType: events,
      TestIds: { INTERSTITIAL: "test-unit" },
      InterstitialAd: {
        createForAdRequest: () => {
          const listeners = new Map();
          const ad = {
            loadCalls: 0,
            showCalls: 0,
            rejectShow: false,
            addAdEventListener: (event, callback) => {
              if (!listeners.has(event)) listeners.set(event, new Set());
              listeners.get(event).add(callback);
              return () => listeners.get(event).delete(callback);
            },
            emit: (event, value) => listeners.get(event)?.forEach((callback) => callback(value)),
            count: () => [...listeners.values()].reduce((total, values) => total + values.size, 0),
            load: () => {
              if (settings.failLoad) throw Error("failed to preload");
              ad.loadCalls++;
            },
            show: async () => {
              ad.showCalls++;
              if (ad.rejectShow) throw Error("Presentation failed");
              ad.emit("opened");
            },
          };
          ads.push(ad);
          return ad;
        },
      },
    },
    "src/constants/ads.ts": {
      AdMobInterstitialConfig: {},
      InterstitialAdTiming: { loadTimeoutMs: 20, openTimeoutMs: 50, loadRetryDelayMs: 10000 },
    },
    "src/lib/ads/adUnitId.ts": { resolveAdMobAdUnitId: () => unitId },
    "src/lib/ads/adRequestOptions.ts": { getAdRequestOptions: () => ({}) },
    "src/lib/ads/adMobLoadError.ts": { logAdMobLoadError: (...args) => errors.push(args) },
    "src/lib/logAppError.ts": { logAppError: (...args) => errors.push(args), logAppWarning() {} },
  });
  return { ...load("src/lib/ads/interstitialAd.native.ts"), ads, errors, settings };
}

async function display(f) {
  const pending = f.showInterstitialAd("share-code-copy", { waitForLoad: true });
  const ad = f.ads.at(-1);
  ad.emit("loaded");
  await flush();
  ad.emit("closed");
  assert.equal(await pending, true);
  assert.equal(ad.showCalls, 1);
  assert.equal(ad.count(), 0);
}

test("each copy loads and presents a fresh ad and concurrent presentation is rejected", async () => {
  const f = setup();
  const first = f.showInterstitialAd("share-code-copy", { waitForLoad: true });
  assert.equal(f.ads[0].showCalls, 0);
  assert.equal(await f.showInterstitialAd("share-code-copy", { waitForLoad: true }), false);
  f.ads[0].emit("loaded");
  await flush();
  assert.equal(f.ads[0].showCalls, 1);
  f.ads[0].emit("closed");
  assert.equal(await first, true);
  assert.equal(f.ads[0].count(), 0);
  await display(f);
  assert.equal(f.ads.length, 3);
});

test("a disabled placement cannot show even if the ad loads after the policy changed", async () => {
  const f = setup();
  let allowed = true;
  const pending = f.showInterstitialAd("share-code-copy", {
    waitForLoad: true,
    canDisplay: () => allowed,
  });
  allowed = false;
  f.ads[0].emit("loaded");
  assert.equal(await pending, false);
  assert.equal(f.ads[0].showCalls, 0);
  f.stopInterstitialAds();
  assert.equal(f.ads[0].count(), 0);
});

test("disabling an already visible ad leaves dismissal with the SDK, then stops preloading", async () => {
  const f = setup();
  const pending = f.showInterstitialAd("share-code-copy", { waitForLoad: true });
  f.ads[0].emit("loaded");
  await flush();
  f.stopInterstitialAds();
  f.ads[0].emit("closed");
  assert.equal(await pending, true);
  assert.equal(f.ads.length, 1);
  assert.equal(f.ads[0].count(), 0);
});

test("load errors resolve without blocking and the next copy retries loading", async () => {
  const f = setup();
  const pending = f.showInterstitialAd("share-code-copy", { waitForLoad: true });
  f.ads[0].emit("error", Error("No fill"));
  assert.equal(await pending, false);
  assert.equal(f.ads[0].count(), 0);
  await display(f);
});

test("loading times out cleanly and a later loaded ad remains usable on the next copy", async () => {
  const f = setup();
  assert.equal(await f.showInterstitialAd("share-code-copy", { waitForLoad: true }), false);
  assert.equal(f.ads[0].count(), 4);
  await display(f);
});

test("presentation failure cancels dismissal listeners and allows a later attempt", async () => {
  const f = setup();
  f.preloadInterstitialAd();
  f.ads[0].emit("loaded");
  f.ads[0].rejectShow = true;
  assert.equal(await f.showInterstitialAd("share-code-copy", { waitForLoad: true }), false);
  assert.equal(f.ads[0].count(), 0);
  await display(f);
});

test("display errors settle the copy ad request and missing unit IDs do not wait forever", async () => {
  const f = setup();
  const pending = f.showInterstitialAd("share-code-copy", { waitForLoad: true });
  f.ads[0].emit("loaded");
  await flush();
  f.ads[0].emit("error", Error("Display failed"));
  assert.equal(await pending, false);
  await display(f);
  const unconfigured = setup("");
  assert.equal(
    await unconfigured.showInterstitialAd("share-code-copy", { waitForLoad: true }),
    false,
  );
  assert.equal(unconfigured.ads.length, 0);
});

test("other placements retain their existing ready-only behavior", async () => {
  const f = setup();
  assert.equal(await f.showInterstitialAd("annual-report-download"), false);
  f.ads[0].emit("loaded");
  const pending = f.showInterstitialAd("annual-report-download");
  await flush();
  f.ads[0].emit("closed");
  assert.equal(await pending, true);
});

test("a first entry uses only an already loaded regular interstitial, never a delayed one", async () => {
  const f = setup();
  f.preloadInterstitialAd();
  const ad = f.ads[0];
  assert.equal(await f.showInterstitialAd("daily-first-entry-save"), false);
  ad.emit("loaded");
  await flush();
  assert.equal(ad.showCalls, 0);
  const pending = f.showInterstitialAd("daily-first-entry-save");
  assert.equal(ad.showCalls, 1);
  assert.equal(await f.showInterstitialAd("daily-first-entry-save"), false);
  ad.emit("closed");
  assert.equal(await pending, true);
  assert.equal(ad.count(), 0);
  assert.equal(f.ads[1].loadCalls, 1);
});

test("a silent SDK or missing open event releases the ad without blocking future use", async () => {
  for (const response of ["never", "resolved"]) {
    const f = setup();
    f.preloadInterstitialAd();
    const ad = f.ads[0];
    ad.emit("loaded");
    ad.show = () => (response === "never" ? new Promise(() => {}) : Promise.resolve());
    assert.equal(await f.showInterstitialAd("daily-first-entry-save"), false);
    assert.equal(ad.count(), 0);
    ad.emit("opened");
    await display(f);
  }
});

test("an error or dismissal settles the ad even before show resolves", async () => {
  for (const event of ["error", "closed"]) {
    const f = setup();
    f.preloadInterstitialAd();
    const ad = f.ads[0];
    ad.emit("loaded");
    let rejectLate;
    ad.show = () =>
      new Promise((_, reject) => {
        rejectLate = reject;
      });
    const pending = f.showInterstitialAd("daily-first-entry-save");
    ad.emit("opened");
    ad.emit(event, Error("failed"));
    assert.equal(await pending, event === "closed");
    assert.equal(ad.count(), 0);
    rejectLate(Error("late native failure"));
    await display(f);
  }
});

test("the open timeout never cuts short a visible interstitial", async () => {
  const f = setup();
  f.preloadInterstitialAd();
  const ad = f.ads[0];
  ad.emit("loaded");
  const pending = f.showInterstitialAd("daily-first-entry-save");
  await new Promise((resolve) => setTimeout(resolve, 70));
  assert.equal(ad.count(), 4);
  assert.equal(await f.showInterstitialAd("share-code-copy"), false);
  ad.emit("closed");
  assert.equal(await pending, true);
});

test("a failure to preload a replacement ad does not break dismissal", async () => {
  const f = setup();
  f.preloadInterstitialAd();
  const ad = f.ads[0];
  ad.emit("loaded");
  const pending = f.showInterstitialAd("daily-first-entry-save");
  f.settings.failLoad = true;
  ad.emit("closed");
  assert.equal(await pending, true);
  assert.equal(f.ads[1].count(), 0);
  assert.equal(f.errors.at(-1)[2].step, "preload_interstitial_ad");
  f.settings.failLoad = false;
  await display(f);
});
