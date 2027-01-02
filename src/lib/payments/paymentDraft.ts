import { AssetLinkConfig } from "../../constants/assetLink";
import { EXPENSE_CATEGORIES } from "../../constants/expenseCategories";
import { PaymentCopy } from "../../constants/paymentCopy";
import { paymentCategoryRules, paymentProcessors } from "../../constants/paymentCategories";
import type { CategoryDefinition } from "../../types/category";
import type { LedgerEntry, LedgerEntryDraft } from "../../types/ledger";
import { createDraft } from "../../utils/ledgerEntries";
import type { Payment } from "./parsePayment";

export function merchantKey(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/^(?:\(주\)|주식회사)/, "");
}

function sameMerchant(
  entry: LedgerEntry,
  merchant: string,
  userId: string,
  type: LedgerEntry["type"] = "expense",
) {
  return (
    entry.authorId === userId && entry.type === type && merchantKey(entry.content) === merchant
  );
}

export function alreadyRecorded(payment: Payment, entries: LedgerEntry[], userId: string) {
  const merchant = merchantKey(payment.content);
  return entries.some(
    (entry) =>
      entry.date === payment.date &&
      entry.amount === payment.amount &&
      sameMerchant(entry, merchant, userId, payment.type),
  );
}

function suggestCategory(
  payment: Payment,
  userId: string,
  entries: LedgerEntry[],
  categories: CategoryDefinition[],
) {
  const merchant = merchantKey(payment.content);
  if (
    !merchant ||
    paymentProcessors.test(merchant) ||
    payment.content === PaymentCopy.deposit ||
    payment.content === PaymentCopy.transfer
  )
    return;
  const type = payment.type ?? "expense";
  let previous: LedgerEntry | undefined;
  let mixed = false;
  for (const entry of entries) {
    if (entry.date > payment.date || !sameMerchant(entry, merchant, userId, type)) continue;
    if (previous && entry.categoryId !== previous.categoryId) mixed = true;
    if (!previous || entry.date > previous.date) previous = entry;
  }
  if (previous) {
    if (previous.categoryId === AssetLinkConfig.loanCategoryId) return;
    const category = categories.find(
      (item) => item.type === type && item.id === previous.categoryId,
    );
    return category && { category, review: mixed };
  }

  if (type === "income" || payment.content === PaymentCopy.allowance) {
    const category = categories.find(
      (item) => item.type === type && item.label.split(/[\s/·,&+]+/).includes(payment.content),
    );
    return category && { category, review: true };
  }

  let suggestion;
  for (const rule of paymentCategoryRules) {
    if (!rule.match.test(merchant)) continue;
    if (suggestion) return; // Conflicting businesses or a payment processor plus a store.
    suggestion = rule;
  }
  if (!suggestion) return;
  // Keep the original ID and meaning, including combined labels like 외식/간식.
  const original = EXPENSE_CATEGORIES.find((item) => item.label === suggestion.label);
  const category = categories.find(
    (item) =>
      item.id === original?.id &&
      item.type === "expense" &&
      item.source === "system" &&
      item.label.split(/[\s/·,&+]+/).includes(suggestion.label),
  );
  return category && { category, review: "review" in suggestion };
}

export function paymentDraft(
  payment: Payment,
  userId: string,
  entries: LedgerEntry[],
  categories: CategoryDefinition[],
  quick = false,
): LedgerEntryDraft | undefined {
  if (quick && (payment.reviewOnly || payment.type === "income")) return;
  const suggestion = suggestCategory(payment, userId, entries, categories);
  if (quick && (!suggestion || suggestion.review)) return;
  const category = suggestion?.category;
  return {
    ...createDraft(payment.date, userId),
    type: payment.type ?? "expense",
    requestId: payment.id,
    payment: { source: payment.source },
    amount: String(payment.amount),
    content: payment.content,
    category: category?.label ?? "",
    categoryId: category?.id ?? "",
  };
}
