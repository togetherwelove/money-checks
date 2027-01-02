import { PaymentCopy as Copy } from "../../constants/paymentCopy";
import { PaymentAssetCopy } from "../../constants/paymentAssets";
import type { PaymentAssetRules, PaymentCashAsset } from "../../types/paymentAsset";
import { runStartupCheck } from "../startupCheck";
import { applyPaymentAsset, paymentAssetState, paymentCashAssets } from "./paymentAssets";
import { showNativeToast } from "../nativeToast";
import type { LedgerEntry, LedgerEntryDraft } from "../../types/ledger";
import type { Payment } from "./parsePayment";
import { alreadyRecorded } from "./paymentDraft";
import type { Candidate } from "./paymentInbox";

export type PaymentRegistration = {
  userId: string;
  entries: LedgerEntry[];
  assetRules?: PaymentAssetRules;
  verifyAssets: (
    bookId: string,
    signal: AbortSignal,
    assetId?: string,
  ) => Promise<{ assets: PaymentCashAsset[] } | undefined>;
  openDraft: (payment: Payment) => boolean;
  quickDraft: (payment: Payment) => LedgerEntryDraft | undefined;
  verifyDay: (bookId: string, from: string, to: string) => Promise<LedgerEntry[]>;
  saveDraft: (draft: LedgerEntryDraft) => Promise<boolean | { latest: LedgerEntry }>;
};

// Only the authenticated notification action can enter the direct-save path.
// Keep the local record and the same request ID until the save or draft transfer succeeds.
export async function registerPayment(
  item: Candidate,
  bookId: string,
  quick: boolean,
  current: () => PaymentRegistration | undefined,
  signal: AbortSignal,
) {
  const context = current();
  if (!context) return false;
  let duplicate = item.possibleDuplicate || alreadyRecorded(item, context.entries, context.userId);
  let reason: string | undefined = item.reviewOnly
    ? Copy.checkBankEntry
    : quick
      ? Copy.checkCategory
      : undefined;
  if (
    quick &&
    !item.reviewOnly &&
    item.type !== "income" &&
    !duplicate &&
    context.quickDraft(item)
  ) {
    // Calendar data may cover a different month, or another device may have just registered it.
    const preset = context.assetRules?.[item.source]?.expense;
    const [day, portfolio] = await Promise.all([
      context.verifyDay(bookId, item.date, item.date).catch(() => undefined),
      preset === null
        ? null
        : runStartupCheck((request) => context.verifyAssets(bookId, request, preset), signal).catch(
            () => undefined,
          ),
    ]);
    const latest = current();
    if (!latest || signal.aborted) return false;
    reason = Copy.checkPayment;
    if (day) {
      duplicate =
        alreadyRecorded(item, day, latest.userId) ||
        alreadyRecorded(item, latest.entries, latest.userId);
      const draft = !duplicate && latest.quickDraft(item);
      if (draft) {
        const cash = paymentCashAssets(portfolio?.assets ?? [], latest.userId, bookId);
        const state = paymentAssetState(draft, cash, latest.assetRules);
        if (portfolio === undefined || !state || state.blocked || preset !== state.preset) {
          reason = PaymentAssetCopy.review;
        } else if ((await latest.saveDraft(applyPaymentAsset(draft, state.selected))) === true) {
          showNativeToast(
            state.account
              ? PaymentAssetCopy.saved(draft.category, state.account.name)
              : Copy.saved(draft.category),
          );
          return true;
        }
      }
    }
  }
  const latest = current();
  if (!latest) return false;
  if (!latest.openDraft(item)) {
    showNativeToast(Copy.busy);
    return false;
  }
  const message = duplicate
    ? Copy.duplicate
    : (reason ?? (item.estimatedDate ? Copy.receivedDate : undefined));
  if (message) showNativeToast(message);
  return true;
}
