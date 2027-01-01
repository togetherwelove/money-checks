import { PaymentCopy as Copy } from "../../constants/paymentCopy";
import { showNativeToast } from "../nativeToast";
import type { LedgerEntry, LedgerEntryDraft } from "../../types/ledger";
import type { Payment } from "./parsePayment";
import { alreadyRecorded } from "./paymentDraft";
import type { Candidate } from "./paymentInbox";

export type PaymentRegistration = {
  userId: string;
  entries: LedgerEntry[];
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
) {
  const context = current();
  if (!context) return false;
  let duplicate = item.possibleDuplicate || alreadyRecorded(item, context.entries, context.userId);
  let reason: string | undefined = item.reviewOnly
    ? Copy.checkBankEntry
    : quick
      ? Copy.checkCategory
      : undefined;
  if (quick && !item.reviewOnly && !duplicate && context.quickDraft(item)) {
    // Calendar data may cover a different month, or another device may have just registered it.
    let day: LedgerEntry[] | undefined;
    try {
      day = await context.verifyDay(bookId, item.date, item.date);
    } catch {
      // A failed duplicate check must never be treated as an empty day.
    }
    const latest = current();
    if (!latest) return false;
    reason = Copy.checkPayment;
    if (day) {
      duplicate =
        alreadyRecorded(item, day, latest.userId) ||
        alreadyRecorded(item, latest.entries, latest.userId);
      const draft = !duplicate && latest.quickDraft(item);
      if (draft && (await latest.saveDraft(draft)) === true) {
        showNativeToast(Copy.saved(draft.category));
        return true;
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
