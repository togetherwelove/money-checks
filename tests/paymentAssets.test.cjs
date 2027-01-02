const assert = require("node:assert/strict");
const test = require("node:test");
const { modules } = require("./annualReportHelpers.cjs");
const { device, tick, message } = require("./paymentDevice.cjs");

const load = modules({ "expo-crypto": { randomUUID: () => "unused" } });
const { paymentAssetState, paymentCashAssets, commitPaymentAssetRule, applyPaymentAsset } = load(
  "src/lib/payments/paymentAssets.ts",
);
const { AssetLinkCopy } = load("src/constants/assetLink.ts");
const { PaymentAssetCopy } = load("src/constants/paymentAssets.ts");
const account = {
  book_id: "home",
  id: "market",
  kind: "cash",
  name: "온누리",
  current_balance: 9000,
  user_id: "me",
  is_shared: false,
  deleted_on: null,
};
const shared = { ...account, id: "shared", name: "생활비", user_id: "partner", is_shared: true };
const draft = {
  requestId: "payment-id",
  type: "expense",
  amount: "9000",
  payment: { source: "onnuri" },
};
const rules = { onnuri: { expense: "market" }, ibk: { expense: null, income: "shared" } };

test("quick lookup asks for one live cash ID or the approved account, without reading history", async () => {
  const calls = [];
  let response = { data: [{ id: "market" }] };
  const query = {
    abortSignal(signal) {
      calls.push(["signal", signal]);
      return response;
    },
  };
  for (const key of ["from", "select", "eq", "is", "limit"]) {
    query[key] = (...args) => {
      calls.push([key, ...args]);
      return query;
    };
  }
  const { verifyPaymentAssets } = modules({
    "src/lib/supabase.ts": { supabase: query },
    "src/lib/logAppError.ts": {},
  })("src/lib/personalAssets.ts");
  const controller = new AbortController();
  const signal = controller.signal;
  assert.equal(await verifyPaymentAssets("home", signal), undefined);
  assert.deepEqual(calls, [
    ["from", "personal_assets"],
    ["select", "id"],
    ["eq", "book_id", "home"],
    ["eq", "kind", "cash"],
    ["is", "deleted_on", null],
    ["limit", 1],
    ["signal", signal],
  ]);
  response = { data: [] };
  assert.equal((await verifyPaymentAssets("home", signal)).assets.length, 0);
  calls.length = 0;
  response = { data: [account] };
  assert.equal((await verifyPaymentAssets("home", signal, "market")).assets[0], account);
  assert.ok(calls.some(([, key, value]) => key === "id" && value === "market"));
  assert.match(calls[1][1], /current_balance/);
  assert.doesNotMatch(calls[1][1], /note/);
  controller.abort();
  assert.equal(await verifyPaymentAssets("home", signal, "market"), undefined);
  response = { data: null, error: new Error("offline") };
  await assert.rejects(verifyPaymentAssets("home", new AbortController().signal), /offline/);
});

test("only accessible, active cash assets in the current book can be suggested", () => {
  const eligible = paymentCashAssets(
    [
      account,
      shared,
      { ...shared, is_shared: false },
      { ...account, book_id: "other" },
      { ...shared, deleted_on: "2026-10-01" },
      { ...account, kind: "loan" },
      { ...shared, kind: "stock" },
    ],
    "me",
    "home",
  );
  assert.deepEqual(eligible, [account, shared]);
  assert.equal(paymentAssetState(draft, []).visible, false);
  assert.equal(paymentAssetState(draft, []).blocked, false);
  assert.equal(paymentAssetState(draft, eligible).blocked, true);
  assert.equal(paymentAssetState(draft, eligible, rules).blocked, false);
  assert.equal(
    paymentAssetState({ ...draft, amount: "9001" }, eligible, rules).issue,
    AssetLinkCopy.balanceError,
  );
  assert.equal(paymentAssetState(draft, [], rules).blocked, true);
  assert.equal(paymentAssetState(draft, [], undefined, true).blocked, true);
  const skip = { ...draft, payment: { ...draft.payment, choice: null } };
  assert.equal(paymentAssetState(skip, [], rules, false, AssetLinkCopy.loadError).blocked, false);
});

test("default, one-time override, explicit opt-out and clearing remain distinct", () => {
  const writes = [];
  const settings = {
    change: (...args) => {
      writes.push(args);
      return true;
    },
  };
  function complete(payment) {
    const current = { ...draft, payment: { ...draft.payment, ...payment } };
    const state = paymentAssetState(current, [account, shared], rules);
    const entry = applyPaymentAsset(current, state.selected);
    assert.equal(entry.payment, undefined);
    assert.equal(entry.requestId, draft.requestId);
    if (entry.assetLink) assert.equal(entry.assetLink.requestId, draft.requestId);
    assert.equal(commitPaymentAssetRule(current, state, settings), true);
    return entry.assetLink?.cashAssetId;
  }
  assert.equal(complete({}), "market");
  assert.equal(complete({ choice: "shared" }), "shared");
  assert.equal(complete({ choice: null }), undefined);
  assert.equal(writes.length, 0);
  complete({ choice: "shared", remember: true });
  complete({ choice: null, remember: true });
  complete({ choice: "market", remember: false });
  assert.deepEqual(writes, [
    ["onnuri", "expense", "shared"],
    ["onnuri", "expense", null],
    ["onnuri", "expense", undefined],
  ]);
  const bank = { ...draft, payment: { source: "ibk" } };
  assert.equal(paymentAssetState(bank, [shared], rules).selected, null);
  assert.equal(
    paymentAssetState({ ...bank, type: "income", amount: "2500000" }, [shared], rules).account,
    shared,
  );
});

test("payment preferences merge with incoming notices and cannot cross book, account or connection", async () => {
  const d = device();
  await d.render().connect();
  const original = d.render().assets;
  const id = d.deliver("kb");
  await tick();
  assert.equal(original.change("ibk", "income", "market"), true);
  assert.equal(original.change("ibk", "expense", null), true);
  assert.equal(d.stored().pending[0].id, id);
  assert.equal(d.stored().assetRules.ibk.income, "market");
  assert.equal(d.stored().assetRules.ibk.expense, null);
  assert.equal(d.render({ book: { id: "other" } }).assets, undefined);
  assert.equal(original.change("kb", "expense", "other"), false);
  assert.equal(d.render({ book: { id: "home" }, userId: "partner" }).assets, undefined);
  assert.equal(original.change("kb", "expense", "other"), false);
  await tick();
  d.render({ userId: "me" });
  await tick();
  d.render().disconnect();
  await d.render().connect();
  assert.equal(original.change("kb", "expense", "market"), false);
  assert.equal(d.stored().assetRules, undefined);
  const latest = d.render().assets;
  d.toggleWrite(true);
  assert.equal(latest.change("kb", "expense", "market"), false);
  assert.equal(d.stored().assetRules, undefined);
  d.toggleWrite(false);
  assert.equal(latest.change("kb", "expense", "market"), true);
  assert.equal(latest.change("kb", "expense", undefined), true);
  assert.equal(d.stored().assetRules.kb, undefined);
  d.unmount();
});

test("quick registration uses only the explicit matching app account and retains the notice ID", async () => {
  const d = device();
  await d
    .render({
      verifyAssets: async (book, signal, assetId) => {
        assert.equal(book, "home");
        assert.equal(assetId, "market");
        assert.equal(signal.aborted, false);
        return { assets: [account, shared] };
      },
    })
    .connect();
  d.render().assets.change("kb", "expense", "market");
  d.render().assets.change("toss", "expense", "shared");
  const id = d.deliver("kb");
  await d.tap(id, true);
  assert.equal(d.opened.length, 0);
  assert.equal(d.saved.length, 1);
  assert.equal(d.saved[0].assetLink.cashAssetId, "market");
  assert.equal(d.saved[0].requestId, id);
  assert.equal(d.saved[0].payment, undefined);
  assert.match(d.toasts.at(-1), /온누리/);
  await d.tap(id, true);
  assert.equal(d.saved.length, 1);
  const duplicate = d.deliver("toss");
  await d.tap(duplicate, true);
  assert.equal(d.saved.length, 1);
  assert.equal(d.opened.at(-1).id, duplicate);
  assert.match(d.toasts.at(-1), /중복/);
  d.unmount();
});

test("a late account lookup after disconnect cannot save or open a stale draft", async () => {
  const d = device();
  let finish, request;
  await d
    .render({
      verifyAssets: (_book, signal) =>
        new Promise((resolve) => {
          request = signal;
          finish = resolve;
        }),
    })
    .connect();
  d.render().assets.change("kb", "expense", "market");
  await d.tap(d.deliver("kb"), true);
  d.render().disconnect();
  d.render();
  assert.equal(request.aborted, true);
  finish({ assets: [account] });
  await tick();
  assert.equal(d.opened.length + d.saved.length, 0);
  assert.equal(d.stored(), null);
  d.unmount();
});

test("missing, inaccessible, deleted, insufficient or unverified assets require review without a write", async () => {
  for (const [reason, assets] of [
    ["first", [account]],
    ["deleted", [{ ...account, deleted_on: "2026-10-01" }]],
    ["not shared", [{ ...account, user_id: "partner" }]],
    ["removed", []],
    ["balance", [{ ...account, current_balance: 8499 }]],
    ["error", null],
  ]) {
    const d = device();
    await d
      .render({
        verifyAssets: async () => {
          if (!assets) throw Error("network");
          return { assets };
        },
      })
      .connect();
    if (reason !== "first") d.render().assets.change("kb", "expense", "market");
    const id = d.deliver("kb");
    await d.tap(id, true);
    assert.equal(d.opened.at(-1)?.id, id, reason);
    assert.equal(d.saved.length, 0, reason);
    assert.equal(d.toasts.at(-1), PaymentAssetCopy.review, reason);
    d.unmount();
  }
});

test("explicit no-link skips the lookup; a changed default during verification requires review", async () => {
  const d = device();
  let checks = 0;
  await d
    .render({
      verifyAssets: async () => {
        checks++;
        return { assets: [account] };
      },
    })
    .connect();
  d.render().assets.change("kb", "expense", null);
  await d.tap(d.deliver("kb"), true);
  assert.equal(checks, 0);
  assert.equal(d.saved.length, 1);
  assert.equal(d.saved[0].assetLink, undefined);
  let finish;
  d.render({
    verifyAssets: () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  }).assets.change("kb", "expense", "market");
  const id = d.deliver("kb", message.replace("8,500", "8,300"));
  await d.tap(id, true);
  d.render().assets.change("kb", "expense", "shared");
  d.render();
  finish({ assets: [account, shared] });
  await tick();
  assert.equal(d.saved.length, 1);
  assert.equal(d.opened.at(-1).id, id);
  d.unmount();
});
