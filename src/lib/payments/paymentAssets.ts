import { AssetLinkCopy } from "../../constants/assetLink";
import { PaymentAssetCopy as Copy } from "../../constants/paymentAssets";
import { isPaymentSource } from "../../constants/paymentNotifications";
import type { LedgerEntryDraft } from "../../types/ledger";
import type {
  PaymentAssetChoice,
  PaymentAssetRules,
  PaymentAssetSettings,
  PaymentCashAsset,
} from "../../types/paymentAsset";
import { createRecentEntryAssetLink } from "../recentEntryAsset";

export function paymentCashAssets(assets: PaymentCashAsset[], userId: string, bookId: string) {
  return assets.filter(
    (asset) =>
      asset.book_id === bookId &&
      (asset.user_id === userId || asset.is_shared) &&
      asset.kind === "cash" &&
      !asset.deleted_on,
  );
}

export function paymentAssetName(asset: PaymentCashAsset) {
  return asset.is_shared ? Copy.shared(asset.name) : asset.name;
}

// Use the same decision for the notification action and the editable form. Never fall back
// to an unrelated recent account when an approved asset disappears.
export function paymentAssetState(
  draft: LedgerEntryDraft,
  cash: PaymentCashAsset[],
  rules?: PaymentAssetRules,
  loading = false,
  failure?: string,
) {
  const payment = draft.payment;
  if (!payment || !isPaymentSource(payment.source)) return;
  const preset = rules?.[payment.source]?.[draft.type];
  const selected = payment.choice === undefined ? preset : payment.choice;
  const account = cash.find((asset) => asset.id === selected);
  const issue =
    failure ??
    (loading || !selected
      ? undefined
      : !account || !Number.isFinite(account.current_balance)
        ? Copy.unavailable
        : draft.type === "expense" && Number(draft.amount) > account.current_balance
          ? AssetLinkCopy.balanceError
          : undefined);
  const required = Boolean(
    loading || issue || cash.length || preset !== undefined || selected !== undefined,
  );
  return {
    source: payment.source,
    preset,
    selected,
    account,
    cash,
    loading,
    issue,
    visible: required,
    blocked: selected !== null && required && Boolean(loading || issue || !account),
    remember: payment.remember ?? (preset !== undefined && selected === preset),
  };
}

export type PaymentAssetState = NonNullable<ReturnType<typeof paymentAssetState>>;

export function applyPaymentAsset(
  draft: LedgerEntryDraft,
  choice?: PaymentAssetChoice,
): LedgerEntryDraft {
  const { payment, assetLink, ...entry } = draft;
  return choice
    ? { ...entry, assetLink: createRecentEntryAssetLink(choice, draft.requestId) }
    : entry;
}

// Only an explicit switch change can replace or clear a saved rule, and only after a save.
export function commitPaymentAssetRule(
  draft: LedgerEntryDraft,
  state?: PaymentAssetState,
  settings?: PaymentAssetSettings,
) {
  if (!state || draft.payment?.remember === undefined || state.selected === undefined) return true;
  if (state.remember && state.selected !== state.preset)
    return settings?.change(state.source, draft.type, state.selected) ?? false;
  if (!state.remember && state.selected === state.preset)
    return settings?.change(state.source, draft.type, undefined) ?? false;
  return true;
}
