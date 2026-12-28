const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, entry } = require("./annualReportHelpers.cjs");

function session(data = new Map()) {
  const removed = [],
    prompts = [];
  const storage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, v) => data.set(key, v),
    removeItem: (key) => data.delete(key),
  };
  const load = modules({
    "src/lib/appStorage.ts": { appStorage: storage },
    "src/lib/nativeToast.ts": { showNativeToast() {} },
    "src/lib/entryDraftPhotoFile.ts": {
      canReadEntryDraftPhoto: (uri) => !!uri,
      removeEntryDraftPhoto: (uri) => removed.push(uri),
    },
    "react-native": { Alert: { alert: (...args) => prompts.push(args) } },
  });
  return { load, storage, removed, prompts, ...load("src/lib/entryComposerDraftStorage.ts") };
}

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
