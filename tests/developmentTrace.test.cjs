const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");
const ts = require("typescript");

const { outputText } = ts.transpileModule(fs.readFileSync("src/lib/performanceTrace.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
});

function captureTrace(dev, verbose) {
  const exports = {};
  const lines = [];
  let now = 0;
  vm.runInNewContext(outputText, {
    exports,
    __DEV__: dev,
    process: { env: { EXPO_PUBLIC_VERBOSE_LOGS: verbose } },
    console: { info: (...args) => lines.push(args) },
    Date: { now: () => now },
  });

  const trace = exports.createPerformanceTrace("LedgerEntries", {
    bookId: "private-book",
    monthCount: 2,
  });
  now = 17;
  trace("loaded_month_group", { entryCount: 5, amount: 1000, userId: "private-user" });
  exports.logDevelopmentTrace?.("AdMob", "banner_loaded");
  exports.logDevelopmentTrace?.("AdMob", "interstitial.loaded", {
    isLoaded: true,
    elapsedSinceOpenMs: null,
  });
  return lines;
}

test("routine ledger and ad logs stay quiet by default and in production", () => {
  assert.deepEqual(captureTrace(true), []);
  assert.deepEqual(captureTrace(true, "0"), []);
  assert.deepEqual(captureTrace(false, "1"), []);
});

test("verbose development logs use one line per event with only timing, counts and flags", () => {
  assert.deepEqual(captureTrace(true, "1"), [
    ["[LedgerEntries] loaded_month_group elapsedMs=17 monthCount=2 entryCount=5"],
    ["[AdMob] banner_loaded"],
    ["[AdMob] interstitial.loaded isLoaded=true"],
  ]);
});
