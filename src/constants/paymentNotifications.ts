import { bankSources } from "./paymentBanks";

const minute = 60 * 1000;
export const PaymentConfig = {
  minimumIOS: 27,
  action: "preparePaymentEntry",
  alertCategory: "moneyChecksPayment",
  withdrawalCategory: "moneyChecksWithdrawal",
  saveAction: "savePayment",
  openAction: "reviewPayment",
  nativeModule: "AppIntentsSetup",
  storageKey: "payments:link:v1",
  lifetime: 24 * 60 * minute,
  duplicateWindow: 2 * minute,
  recentLimit: 100,
  shortcutApp: "shortcuts://",
  maxMerchantLength: 80,
} as const;

export function sharedPaymentShortcut(url?: string) {
  const value = url?.trim();
  return value && /^https:\/\/(?:www\.)?icloud\.com\/shortcuts\/[a-f0-9]{32}$/i.test(value)
    ? value
    : null;
}

export const paymentShortcutURL = sharedPaymentShortcut(
  process.env.EXPO_PUBLIC_PAYMENT_SHORTCUT_URL,
);

// Shortcuts supplies the sending app's display name, independent of the card used.
export const PaymentSources = {
  hyundai: ["현대카드", "Hyundai Card"],
  shinhan: [
    "신한 SOL페이",
    "신한 쏠페이",
    "신한플레이",
    "Shinhan SOL Pay",
    "신한카드",
    "신한 SOL페이 - 신한카드 대표플랫폼",
  ],
  kb: ["KB Pay", "KB페이", "KB국민카드"],
  samsung: ["삼성카드", "Samsung Card"],
  monimo: ["모니모", "monimo", "모니모(삼성금융통합앱) 생명 화재 카드 증권"],
  hana: ["하나Pay", "하나페이", "하나카드", "Hana Pay", "하나Pay(하나카드)"],
  woori: ["우리WON카드", "우리카드", "Woori WON Card", "우리카드 우리WON카드"],
  lotte: ["디지로카", "롯데카드", "DIGI LOCA", "디지로카(롯데카드)"],
  nh: ["NH pay", "NH페이", "NH농협카드", "NH pay(NH페이)"],
  bc: ["페이북", "페이북/ISP", "Paybooc", "비씨카드", "BC카드"],
  onnuri: ["디지털온누리", "디지털온누리상품권"],
  ...bankSources,
} as const;

export type PaymentSource = keyof typeof PaymentSources;
export const paymentAppAliases = Object.fromEntries(
  Object.entries(PaymentSources).flatMap(([source, names]) =>
    names.map((name) => [name.toLowerCase().replace(/[\s._-]/g, ""), source]),
  ),
);

export function isPaymentSource(value: unknown): value is PaymentSource {
  return typeof value === "string" && Object.hasOwn(PaymentSources, value);
}
