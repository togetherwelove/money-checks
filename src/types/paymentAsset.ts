import type { PaymentSource } from "../constants/paymentNotifications";
import type { PersonalAsset } from "./asset";
import type { LedgerEntryType } from "./ledger";

export type PaymentCashAsset = Pick<
  PersonalAsset,
  "id" | "book_id" | "user_id" | "is_shared" | "kind" | "deleted_on" | "name" | "current_balance"
>;

// An omitted choice asks the user. A null choice explicitly keeps the ledger entry unlinked.
export type PaymentAssetChoice = string | null;
export type PaymentAssetRules = Partial<
  Record<PaymentSource, Partial<Record<LedgerEntryType, PaymentAssetChoice>>>
>;

// Local composer state only. Never put the notification or connection token in a ledger entry.
export type PaymentAssetDraft = {
  source: PaymentSource;
  choice?: PaymentAssetChoice;
  remember?: boolean;
};

export type PaymentAssetSettings = {
  userId: string;
  bookId: string;
  rules?: PaymentAssetRules;
  change: (source: PaymentSource, type: LedgerEntryType, choice?: PaymentAssetChoice) => boolean;
};
