const assert = require("node:assert/strict");
const { test } = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

const settle = () => new Promise(setImmediate);
test("cash selection only requests balances, cancels outdated reads and never reuses an unverified asset", async () => {
  const state = hooks();
  const requests = [];
  const listeners = new Set();
  const { useAssetLinkOptions } = modules({
    react: state.react,
    "react-native": {
      AppState: {
        addEventListener: (_, cb) => {
          listeners.add(cb);
          return { remove: () => listeners.delete(cb) };
        },
      },
    },
    "src/lib/personalAssets.ts": {
      fetchPersonalAssets: (bookId, scope, signal) =>
        new Promise((resolve, reject) => {
          requests.push({ bookId, scope, signal, resolve, reject });
        }),
    },
  })("src/hooks/useAssetLinkOptions.ts");
  const render = (book = "a", scope = "balances", enabled = true) =>
    state.render(() => useAssetLinkOptions(book, enabled, scope));
  assert.ok(render().loading);
  await settle();
  assert.equal(requests[0].scope, "balances");
  render("b");
  await settle();
  assert.ok(requests[0].signal.aborted);
  requests[0].resolve({ assets: [{ id: "old" }] });
  requests[1].resolve({ assets: [{ id: "new" }] });
  await settle();
  assert.equal(render("b").portfolio.assets[0].id, "new");
  assert.ok(render("b", "full").loading);
  assert.equal(render("b", "full").portfolio.assets.length, 0);
  await settle();
  assert.equal(requests[2].scope, "full");
  requests[2].reject(new Error("offline"));
  await settle();
  const failed = render("b", "full");
  assert.equal(failed.error, true);
  failed.retry();
  assert.ok(render("b", "full").loading);
  await settle();
  assert.equal(listeners.size, 1);
  render("b", "full", false);
  assert.equal(listeners.size, 0);
  assert.ok(requests[3].signal.aborted);
  state.unmount();
});
