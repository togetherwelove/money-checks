const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, hooks } = require("./annualReportHelpers.cjs");

const settle = () => new Promise((resolve) => setImmediate(resolve));
const self = { userId: "self", displayName: "나" };
const other = { userId: "other", displayName: "가족" };

function mount() {
  const h = hooks();
  const listeners = new Set();
  const requests = [];
  const load = modules({
    react: h.react,
    "react-native": {
      AppState: {
        addEventListener: (_, cb) => {
          listeners.add(cb);
          return { remove: () => listeners.delete(cb) };
        },
      },
    },
    "src/lib/ledgerBooks.ts": {
      fetchLedgerBookMembers: (bookId, signal) =>
        new Promise((resolve, reject) => requests.push({ bookId, signal, resolve, reject })),
    },
    "src/lib/appStorage.ts": { appStorage: { getItem: () => null } },
    "src/lib/entryComposerDraftStorage.ts": { readEntryComposerDraft: () => null },
    "src/lib/logAppError.ts": { logAppError: () => {} },
    "src/lib/imageAttachments.ts": {},
    "src/lib/nativeToast.ts": {},
    "expo-crypto": {},
  });
  const { useEntryComposer } = load("src/hooks/useEntryComposer.ts");
  const { useEntryMembers } = load("src/hooks/useEntryMembers.ts");
  const render = (visible = true, book = "first") =>
    h.render(() =>
      useEntryComposer(book, "2026-12-25", "self", useEntryMembers(book, "self", visible)),
    );
  return { render, requests, listeners, unmount: h.unmount };
}

test("manual retry restores both selectors without replacing pending values or the selected member", async () => {
  const ui = mount();
  const initial = ui.render();
  assert.equal(initial.membersLoading, true);
  const assetLink = { cashAssetId: "cash", requestId: "pending" };
  initial.setDraft({ ...initial.draft, assetLink, amount: "900", targetMemberId: "other" });
  await settle();
  ui.requests[0].reject(new Error("offline"));
  await settle();
  const failed = ui.render();
  assert.ok(failed.membersFailed);
  assert.equal(failed.draft.assetLink, assetLink);
  failed.retryMembers();
  assert.ok(ui.render().membersLoading);
  await settle();
  ui.requests[1].resolve([self, other]);
  await settle();
  const recovered = ui.render();
  assert.equal(recovered.members.length, 2);
  assert.equal(recovered.draft.targetMemberName, other.displayName);
  assert.equal(recovered.draft.targetMemberId, other.userId);
  assert.equal(recovered.draft.assetLink, assetLink);
  assert.equal(recovered.draft.amount, "900");
  assert.equal(ui.listeners.size, 0);
  ui.unmount();
});

test("retry with a departed target asks for an explicit replacement and preserves input", async () => {
  const ui = mount();
  const initial = ui.render();
  initial.setDraft({ ...initial.draft, amount: "9500", targetMemberId: other.userId });
  await settle();
  ui.requests[0].reject(new Error("offline"));
  await settle();
  ui.render().retryMembers();
  ui.render();
  await settle();
  ui.requests[1].resolve([self]);
  await settle();
  const result = ui.render();
  assert.equal(result.targetMemberMissing, true);
  assert.equal(result.draft.targetMemberId, other.userId);
  result.update("targetMemberId", self.userId);
  assert.equal(ui.render().targetMemberMissing, false);
  assert.equal(ui.render().draft.amount, "9500");
  ui.unmount();
});

test("no unverified membership is exposed, reopening or resuming retries a failed load once", async () => {
  const ui = mount();
  ui.render(false);
  await settle();
  ui.requests[0].resolve([other]);
  await settle();
  assert.ok(ui.render(false).membersFailed);
  assert.equal(ui.listeners.size, 0);
  assert.ok(ui.render().membersLoading);
  await settle();
  ui.requests[1].reject(new Error("offline"));
  await settle();
  assert.ok(ui.render().membersFailed);
  assert.equal(ui.listeners.size, 1);
  for (const cb of ui.listeners) cb("active");
  ui.render();
  await settle();
  assert.equal(ui.requests.length, 3);
  ui.requests[2].resolve([self]);
  await settle();
  assert.equal(ui.render().members[0], self);
  assert.equal(ui.listeners.size, 0);
  ui.unmount();
});

test("changing books and unmounting cancel pending lookups and stale responses", async () => {
  const ui = mount();
  ui.render();
  await settle();
  ui.render(true, "second");
  await settle();
  assert.equal(ui.requests[0].signal.aborted, true);
  ui.requests[0].resolve([self, other]);
  await settle();
  assert.equal(ui.render(true, "second").members.length, 0);
  ui.unmount();
  assert.equal(ui.requests[1].signal.aborted, true);
  assert.equal(ui.listeners.size, 0);
});
