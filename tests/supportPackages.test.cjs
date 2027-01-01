const assert = require("node:assert/strict");
const test = require("node:test");
const { hooks, modules } = require("./annualReportHelpers.cjs");

test("support products load on demand, late results are ignored and purchases use the active account", async () => {
  const state = hooks();
  const requests = [];
  const purchases = [];
  const errors = [];
  const { useSupportPackages } = modules({
    react: state.react,
    "../lib/subscription/supportClient": {
      loadSupportSnapshot: (id) =>
        new Promise((resolve, reject) => requests.push({ id, resolve, reject })),
      purchaseSupportPackage: async (...args) => purchases.push(args),
    },
    "src/lib/logAppError.ts": { logAppError: (_, error) => errors.push(error) },
  })("src/hooks/useSupportPackages.ts");
  const render = (visible, userId = "me") =>
    state.render(() => useSupportPackages(userId, visible));
  const settle = () => new Promise(setImmediate);
  render(false);
  assert.equal(requests.length, 0);
  assert.equal(render(true).isLoading, true);
  render(false);
  requests[0].resolve({ packages: [{ identifier: "old" }] });
  await settle();
  assert.equal(render(true).packages.length, 0);
  requests[1].reject(new Error("offline"));
  await settle();
  assert.equal(render(true).isLoading, false);
  assert.equal(render(true).packages.length, 0);
  assert.equal(errors.length, 1);
  render(false);
  render(true);
  requests[2].resolve({ packages: [{ identifier: "support_large" }] });
  await settle();
  assert.equal(render(true).packages[0].identifier, "support_large");
  assert.equal(render(true, "other").packages.length, 0);
  assert.equal(requests[3].id, "other");
  requests[3].resolve({ packages: [{ identifier: "support_small" }] });
  await settle();
  assert.equal(purchases.length, 0);
  const current = render(true, "other");
  await current.purchasePackage(current.packages[0].identifier);
  assert.deepEqual(purchases, [["other", "support_small"]]);
  state.unmount();
});
