const assert = require("node:assert/strict");
const { test } = require("node:test");
const { modules, currencyMock } = require("./annualReportHelpers.cjs");
const load = modules({ "src/lib/currencyPreference.ts": currencyMock });
const { getEntryComposerInvalidField, hasEntryComposerDetails } = load(
  "src/utils/entryComposer.ts",
);
const { createDraft } = load("src/utils/ledgerEntries.ts");
const { AssetLinkConfig } = load("src/constants/assetLink.ts");
const completed = { amount: "8500", content: "점심 식사", categoryId: "food" };

test("only saved details or a repayment expand an entry, including the most recent cash account", () => {
  const initial = createDraft("2026-12-13", "self");
  const draft = { ...initial, ...completed };
  assert.equal(hasEntryComposerDetails(initial, "self"), false);
  assert.equal(
    hasEntryComposerDetails(
      { ...draft, note: " ", assetLink: { cashAssetId: null, loanAssetId: null } },
      "self",
    ),
    false,
  );
  assert.equal(hasEntryComposerDetails({ ...draft, note: "가족 모임" }, "self"), false);
  for (const details of [
    { assetLink: { cashAssetId: "cash" } },
    { assetLink: { loanAssetId: "loan" } },
    { categoryId: AssetLinkConfig.loanCategoryId },
    { installmentMonths: 3 },
    { targetMemberId: "other" },
    { photoAttachments: [{ uri: "receipt.jpg" }] },
  ]) {
    assert.equal(
      hasEntryComposerDetails({ ...draft, ...details }, "self"),
      true,
      JSON.stringify(details),
    );
  }
});

test("incomplete and invalid amounts never become saveable", () => {
  for (const amount of ["", "0", "-1", "Infinity", "NaN"]) {
    assert.equal(getEntryComposerInvalidField({ ...completed, amount }), "amount");
  }
  assert.equal(getEntryComposerInvalidField({ ...completed, content: "  " }), "content");
  assert.equal(getEntryComposerInvalidField({ ...completed, categoryId: "  " }), "category");
  assert.equal(getEntryComposerInvalidField(completed), null);
});
