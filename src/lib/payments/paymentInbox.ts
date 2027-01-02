import {
  isPaymentSource,
  PaymentConfig as config,
  type PaymentSource,
} from "../../constants/paymentNotifications";
import type { AppStorage } from "../appStorage.shared";
import type { LedgerEntryType } from "../../types/ledger";
import type { PaymentAssetChoice, PaymentAssetRules } from "../../types/paymentAsset";
import { parsePayment, type Payment } from "./parsePayment";
import { merchantKey } from "./paymentDraft";

export type Candidate = Payment & { possibleDuplicate: boolean };
type Receipt = Pick<Payment, "id" | "receivedAt"> & { signature: string };
export type PaymentLink = {
  token: string;
  userId: string;
  bookId: string;
  pending: Candidate[];
  receipts: Receipt[];
  lastReceived: Partial<Record<PaymentSource, number>>;
  lastUnsupported: boolean;
  lastExcluded?: Partial<Record<PaymentSource, number>>;
  assetRules?: PaymentAssetRules;
};

export function newPaymentLink(userId: string, bookId: string, token: string): PaymentLink {
  return {
    token,
    userId,
    bookId,
    pending: [],
    receipts: [],
    lastReceived: {},
    lastUnsupported: false,
  };
}

export function readPaymentLink(storage: AppStorage): PaymentLink | null {
  const raw = storage.getItem(config.storageKey);
  if (!raw) return null;
  const link = JSON.parse(raw) as PaymentLink;
  if (
    !link?.token ||
    !link.userId ||
    !link.bookId ||
    !Array.isArray(link.pending) ||
    !Array.isArray(link.receipts) ||
    !link.lastReceived
  )
    return null;
  return link;
}

export function storePaymentLink(storage: AppStorage, link: PaymentLink | null) {
  if (!link) storage.removeItem(config.storageKey);
  else storage.setItem(config.storageKey, JSON.stringify(link));
}

export function setPaymentAssetRule(
  storage: AppStorage,
  active: PaymentLink,
  source: PaymentSource,
  type: LedgerEntryType,
  choice?: PaymentAssetChoice,
) {
  // Merge into the latest queue. Another delivery may have arrived during an entry save.
  const link = readPaymentLink(storage);
  if (
    !link ||
    link.token !== active.token ||
    link.userId !== active.userId ||
    link.bookId !== active.bookId ||
    !isPaymentSource(source)
  )
    return null;
  const assetRules = { ...link.assetRules };
  const rule = { ...assetRules[source] };
  if (choice === undefined) delete rule[type];
  else rule[type] = choice;
  if (Object.keys(rule).length) assetRules[source] = rule;
  else delete assetRules[source];
  const next = { ...link, assetRules };
  storePaymentLink(storage, next);
  return next;
}

export function prunePayments(link: PaymentLink, now: number) {
  const fresh = ({ receivedAt }: Receipt | Payment) => receivedAt > now - config.lifetime;
  const pending = link.pending.filter(fresh);
  const receipts = link.receipts.filter(fresh);
  return pending.length === link.pending.length && receipts.length === link.receipts.length
    ? link
    : { ...link, pending, receipts };
}

type Delivery = {
  id: string;
  name: string;
  params: Record<string, unknown>;
  createdAt: number;
};

export type PaymentReceiver = {
  readPayment: (
    token: string,
    id: string,
  ) => { source: string; text: string; kind?: string } | null;
  forgetPayment: (id: string) => void;
  removePendingInvocationAsync: (id: string) => Promise<void>;
};

function append(
  link: PaymentLink,
  event: Delivery,
  source: PaymentSource,
  text: string,
  kind?: string,
) {
  const parsed = parsePayment(event.id, source, text, event.createdAt, kind);
  const receivedAt = event.createdAt;
  const lastReceived = { ...link.lastReceived, [source]: receivedAt };
  if (!parsed) return { ...link, lastReceived, lastUnsupported: true };

  // Keep existing expense signatures valid across an upgrade. Money in and out are distinct.
  const key = [parsed.date, parsed.amount, merchantKey(parsed.content)].join("|");
  const signature = parsed.type === "income" ? parsed.type + "|" + key : key;
  // Two providers can report the same purchase. A second, genuine purchase is still reviewable.
  const possibleDuplicate = link.receipts.some(
    (item) =>
      item.signature === signature &&
      Math.abs(item.receivedAt - receivedAt) <= config.duplicateWindow,
  );
  const receipts = [...link.receipts, { id: event.id, receivedAt, signature }].slice(
    -config.recentLimit,
  );
  return {
    ...link,
    receipts,
    lastReceived,
    lastUnsupported: false,
    pending: [...link.pending, { ...parsed, possibleDuplicate }],
  };
}

// All reads and the local commit are synchronous. Never acknowledge a failed write.
export async function receivePayment(
  event: Delivery,
  receiver: PaymentReceiver,
  storage: AppStorage,
  now: number,
) {
  if (event.name !== config.action) return;
  const { token, noticeId } = event.params;
  if (typeof noticeId === "string") {
    const link = readPaymentLink(storage);
    if (
      link &&
      link.token === token &&
      Math.trunc(event.createdAt) <= now &&
      event.createdAt > now - config.lifetime &&
      !link.receipts.some((item) => item.id === event.id) &&
      !link.pending.some((item) => item.id === event.id)
    ) {
      const notice = receiver.readPayment(token, noticeId);
      if (notice && isPaymentSource(notice.source) && typeof notice.text === "string") {
        const current = prunePayments(link, now);
        if (notice.kind === "excluded") {
          const time = event.createdAt;
          storePaymentLink(storage, {
            ...current,
            lastReceived: { ...current.lastReceived, [notice.source]: time },
            lastExcluded: { ...current.lastExcluded, [notice.source]: time },
            lastUnsupported: false,
          });
        } else {
          storePaymentLink(
            storage,
            append(current, event, notice.source, notice.text, notice.kind),
          );
        }
      }
    }
    receiver.forgetPayment(noticeId);
  }
  await receiver.removePendingInvocationAsync(event.id);
}
