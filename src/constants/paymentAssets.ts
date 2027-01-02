import type { LedgerEntryType } from "../types/ledger";

export const PaymentAssetUi = {
  maxInlineAccounts: 2,
  askAction: "ask",
  skipAction: "skip",
} as const;

export const PaymentAssetCopy = {
  title: "앱별 기본 자산",
  choose: "선택해 주세요",
  ask: "매번 선택",
  sourcePicker: "알림 앱",
  selectApp: "앱 선택",
  once: "이번만",
  shared: (name: string) => name + " · 공유",
  directions: { expense: "출금", income: "입금" },
  pending: "자산을 확인하고 있어요.",
  defaultAsset: (app: string) => app + " 기본",
  hint: (name: string, action: string) => name + " · " + action,
  separator: " / ",
  linkHint:
    "같은 앱에서 여러 카드나 계좌를 쓰면 ‘매번 선택’을 권장해요. 기본 자산은 이 기기의 현재 가계부에만 적용돼요.",
  confirmRule: "같은 앱의 다른 카드나 계좌 알림에도 이 자산이 선택돼요.",
  changeRule: (app: string) => app + " 기본 설정도 변경",
  remember: (app: string, type: LedgerEntryType) =>
    app + (type === "income" ? " 입금에 계속 사용" : " 지출에 계속 사용"),
  rememberNone: (app: string, type: LedgerEntryType) =>
    app + (type === "income" ? " 입금은 자산 없이 기록" : " 지출은 자산 없이 기록"),
  movement: (amount: string, type: LedgerEntryType) =>
    amount + (type === "income" ? " 입금" : " 차감"),
  noMovement: "자산 잔액 변동 없음",
  review: "등록할 자산을 확인해 주세요.",
  unavailable: "기본 자산을 사용할 수 없어요. 다른 자산을 선택하거나 연결을 해제해 주세요.",
  failed: "기본 자산 설정을 저장하지 못했어요. 다시 시도해 주세요.",
  entryOnly: "내역은 저장했지만 기본 자산 설정은 저장하지 못했어요.",
  saved: (category: string, asset: string) => category + " 지출을 " + asset + "에 반영했어요.",
} as const;
