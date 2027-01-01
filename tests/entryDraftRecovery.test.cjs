const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, entry, hooks } = require("./annualReportHelpers.cjs");

function session(data = new Map()) {
  const removed = [],
    prompts = [];
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, v) => data.set(key, v),
    removeItem: (key) => data.delete(key),
  };
  const ui = hooks();
  const load = modules({
    react: ui.react,
    "expo-crypto": { randomUUID: require("node:crypto").randomUUID },
    "src/lib/logAppError.ts": { logAppError() {} },
    "src/lib/appStorage.ts": { appStorage: storage },
    "src/lib/nativeToast.ts": { showNativeToast() {} },
    "src/lib/entryDraftPhotoFile.ts": {
      canReadEntryDraftPhoto: (uri) => !!uri,
      removeEntryDraftPhoto: (uri) => removed.push(uri),
    },
    "react-native": { Alert: { alert: (...args) => prompts.push(args) } },
  });
  return { load, ui, storage, removed, prompts, ...load("src/lib/entryComposerDraftStorage.ts") };
}

test("restart during the second save recovers only that entry, with stable photo and request IDs", () => {
  const data = new Map();
  const app = session(data);
  const { createDraft } = app.load("src/utils/ledgerEntries.ts");
  const { useEntryDraftPersistence } = app.load("src/hooks/useEntryDraftPersistence.ts");
  const context = { userId: "me", bookId: "book", selectedDate: "2026-12-25" };
  const render = (draft, isPristine = false) =>
    app.ui.render(() => useEntryDraftPersistence({ ...context, draft, isPristine }));
  const base = { ...createDraft("2026-11-19", "me"), type: "income" };
  const first = render({ ...base, amount: "500", content: "first", categoryId: "salary" });
  const saved = first.prepareSave();
  first.clearDraft();
  render(base, true);
  assert.equal(app.readEntryComposerDraft(app.storage, "me", "book"), null);
  const second = render({
    ...base,
    amount: "2000",
    content: "second",
    categoryId: "salary",
    photoAttachments: [{ uri: "file:///second.jpg", fileName: "second.jpg" }],
  });
  const pending = second.prepareSave();
  assert.notEqual(pending.requestId, saved.requestId);
  app.ui.unmount();
  const restarted = session(data);
  const recovered = restarted.readEntryComposerDraft(restarted.storage, "me", "book").draft;
  assert.equal(recovered.content, "second");
  assert.equal(recovered.date, base.date);
  assert.equal(recovered.type, "income");
  const again = restarted.load("src/hooks/useEntryDraftPersistence.ts").useEntryDraftPersistence;
  const retry = restarted.ui
    .render(() => again({ ...context, draft: recovered, isPristine: false }))
    .prepareSave();
  assert.equal(retry.requestId, pending.requestId);
  assert.equal(retry.photoAttachments[0].uploadId, pending.photoAttachments[0].uploadId);
  restarted.ui.unmount();
});

test("restart restores a pending request and its photo IDs only within the right user, book and edited row", () => {
  const data = new Map();
  const app = session(data);
  const original = entry("edit", {
    updatedAt: "v1",
    photoAttachments: [{ id: "file", uri: "signed-before", fileName: "old.jpg" }],
  });
  const { createDraftFromEntry } = app.load("src/utils/ledgerEntries.ts");
  const photo = { uploadId: "upload", uri: "file:///new.jpg", fileName: "new.jpg" };
  const pending = {
    ...createDraftFromEntry(entry("new"), "me"),
    requestId: "pending",
    photoAttachments: [photo],
  };
  const modified = {
    ...createDraftFromEntry(original, "me"),
    requestId: "edit-request",
    note: "changed",
  };
  app.persistEntryComposerDraft(app.storage, "me", "book", pending, original.date);
  app.persistEntryComposerDraft(app.storage, "me", "book", modified, original.date, original);
  assert.ok(![...data.values()].join("").includes("signed-before"));
  const next = session(data);
  const read = (user = "me", book = "book", source) =>
    next.readEntryComposerDraft(next.storage, user, book, source);
  assert.equal(read("stranger"), null);
  assert.equal(read("me", "another"), null);
  assert.equal(read("me", "book", { ...original, id: "different" }), null);
  assert.equal(read().draft.requestId, "pending");
  assert.equal(read().draft.photoAttachments[0].uploadId, "upload");
  const latest = {
    ...original,
    photoAttachments: [{ ...original.photoAttachments[0], uri: "signed-after" }],
  };
  const edit = read("me", "book", latest);
  assert.equal(edit.needsReview, false);
  assert.equal(edit.draft.note, "changed");
  assert.equal(edit.draft.photoAttachments[0].uri, "signed-after");
  assert.equal(edit.draft.requestId, "edit-request");
  next.clearEntryComposerDraft(next.storage, "me", "book", latest);
  assert.deepEqual(next.removed, []);
  assert.equal(read().draft.requestId, "pending");
  next.clearEntryComposerDraft(next.storage, "me", "book");
  assert.deepEqual(next.removed, [photo.uri]);
  assert.equal(data.size, 0);
});

test("a stale memo is reviewed against the new amount and current photos without silent overwrites", () => {
  const app = session();
  const { createDraftFromEntry } = app.load("src/utils/ledgerEntries.ts");
  const { recoverEntryEdit } = app.load("src/components/entryComposer/recoverEntryEdit.ts");
  const before = entry("edit", {
    amount: 10000,
    updatedAt: "before",
    photoAttachments: [{ id: "gone", uri: "expired" }],
  });
  const modified = { ...createDraftFromEntry(before, "me"), note: "local memo", requestId: "old" };
  app.persistEntryComposerDraft(app.storage, "me", "book", modified, before.date, before);
  const latest = {
    ...before,
    updatedAt: "after",
    amount: 15000,
    photoAttachments: [{ id: "latest", uri: "fresh" }],
  };
  let draft;
  recoverEntryEdit("me", "book", latest, (d) => {
    draft = d;
  });
  assert.equal(draft, undefined);
  const buttons = app.prompts[0][2];
  buttons[1].onPress();
  assert.equal(draft.amount, "15000");
  assert.equal(draft.note, "local memo");
  assert.equal(draft.requestId, undefined);
  assert.equal(draft.photoAttachments[0].id, "latest");
  buttons[0].onPress();
  assert.equal(draft.note, latest.note);
  assert.equal(draft.amount, "15000");
});
