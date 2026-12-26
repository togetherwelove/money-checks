const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");

const revision = "80056cc4-dac8-4f45-964b-407a817a048a";
const faq = {
  kind: "faq",
  section: "entries",
  item_key: "new",
  enabled: true,
  title: "질문",
  body: "답변",
};
const data = new Map();
function setup(platform = "ios", environment = "production") {
  return modules({
    "src/lib/operations/runtime.ts": { platform, environment, version: "1.2.9" },
    "src/lib/supabase.ts": {},
    "src/lib/appStorage.ts": {
      appStorage: {
        getItem: (key) => data.get(key),
        setItem: (key, value) => data.set(key, value),
        removeItem: (key) => data.delete(key),
      },
    },
  });
}

test("offline cache is limited to guides, expires, and isolates preview and each platform", (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.parse("2026-12-26T02:00Z") });
  const load = setup();
  const { saveGuideCache, readGuideCache } = load("src/lib/operations/guideCache.ts");
  const { offlineOperations } = load("src/lib/operations/snapshot.ts");
  const { PromotionConfig } = load("src/constants/appPromotions.ts");
  saveGuideCache(revision, [faq]);
  const offline = offlineOperations(setup()("src/lib/operations/guideCache.ts").readGuideCache());
  assert.equal(offline.cache.guides.faq[0].items[0].answer, "답변");
  assert.equal(offline.campaigns.length, 0);
  assert.equal(Object.keys(offline.ads).length, 0);
  assert.equal(
    setup("ios", "preview")("src/lib/operations/guideCache.ts").readGuideCache(),
    undefined,
  );
  assert.equal(setup("android")("src/lib/operations/guideCache.ts").readGuideCache(), undefined);
  t.mock.timers.tick(PromotionConfig.guideCacheMs + 1);
  assert.equal(readGuideCache(), undefined);
  assert.equal(data.size, 0);
});

test("corrupt guide data or failed storage cannot prevent offline support", () => {
  const load = setup();
  const { saveGuideCache, readGuideCache } = load("src/lib/operations/guideCache.ts");
  const { validGuideRows, offlineGuides } = load("src/lib/operations/guides.ts");
  assert.equal(validGuideRows([{ ...faq, body: null }]), false);
  assert.equal(validGuideRows([{ ...faq, title: null }]), false);
  assert.equal(validGuideRows([{ ...faq, enabled: false, title: null, body: null }]), true);
  saveGuideCache(revision, [faq]);
  for (const key of data.keys()) data.set(key, "bad-json");
  assert.equal(readGuideCache(), undefined);
  const failing = modules({
    "src/lib/appStorage.ts": {
      appStorage: {
        getItem() {
          throw Error("read");
        },
        setItem() {
          throw Error("write");
        },
      },
    },
  })("src/lib/operations/guideCache.ts");
  assert.equal(failing.readGuideCache(), undefined);
  assert.equal(failing.saveGuideCache(revision, [faq]).guides.faq[0].items[0].question, "질문");
  assert.ok(offlineGuides.faq.length);
  assert.ok(offlineGuides.chat.steps.length);
});
