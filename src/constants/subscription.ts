import { AppFontSize, AppLineHeight } from "./typography";
export const SubscriptionHeroUi = {
  brandDescriptionGap: 16,
  brandFontSize: AppFontSize.display,
  brandLineHeight: AppLineHeight.display,
} as const;

export const SubscriptionTiers = {
  free: "free",
  plus: "plus",
} as const;

export type SubscriptionTier = (typeof SubscriptionTiers)[keyof typeof SubscriptionTiers];

export const SubscriptionConfig = {
  freeAccessibleLedgerBookLimit: 1,
  freeSharedMemberLimit: 2,
  freeOwnedLedgerBookLimit: 1,
  monthlyPackageIdentifier: "monthly",
  plusAccessibleLedgerBookLimit: 3,
  plusOwnedLedgerBookLimit: 3,
  plusSharedMemberLimit: 5,
  plusEntitlementId: "plus",
} as const;

export const RevenueCatConfig = {
  useTestStore: process.env.EXPO_PUBLIC_APP_VARIANT === "development",
  testPublicApiKey: process.env.EXPO_PUBLIC_REVENUECAT_TEST_API_KEY ?? "",
  testKeyPrefix: "test_",
  androidPublicApiKey: process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY ?? "",
  androidKeyPrefix: "goog_",
  iosPublicApiKey: process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY ?? "",
  iosKeyPrefix: "appl_",
  publicApiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? "",
} as const;

export const RevenueCatConfigurationErrors = {
  wrongStoreKey: "RevenueCat SDK key does not match the current store.",
  invalidTestKey: "RevenueCat Test Store requires a test_ SDK key.",
  testKeyInProduction: "RevenueCat Test Store keys cannot be used in the production app.",
} as const;

export const SubscriptionManagementUrls = {
  appStore: "https://apps.apple.com/account/subscriptions",
  googlePlay: "https://play.google.com/store/account/subscriptions",
} as const;

export const SubscriptionMessages = {
  heroBrandName: "알뜰",
  heroBrandPlus: "plus",
  activePlanLabel: "활성화",
  freePlanLabel: "Free 플랜",
  heroDescription:
    "알뜰에서 광고로 불편함 없이\n하나 이상의 가계부를 관리하고,\n더 많은 공유 멤버와 함께하세요.",
  heroPriceLabel: "￦770원/월",
  inactiveRestoreMessage: "구매 내역을 확인했지만 복원할 활성 알뜰 plus 구독이 없어요.",
  manageAction: "구독 관리",
  monthlyPriceSuffix: "/월",
  plusSummary: "현재 구독 중이에요.",
  purchaseAction: "알뜰 plus 구독",
  purchaseError: "알뜰 plus 구독 처리가 잘 안됐어요.",
  androidRenewalNotice:
    "구독은 매월 자동 갱신돼요. 다음 결제를 원하지 않으면 결제일 전에 Google Play에서 해지해 주세요.",
  activeRenewalNotice:
    "구독은 매월 자동 갱신돼요. 해지는 처음 결제한 스토어의 구독 관리에서 할 수 있어요.",
  renewalNotice:
    "구독은 해지하지 않으면 매월 자동 갱신돼요. 다음 결제를 원하지 않으면 현재 이용 기간이 끝나기 최소 24시간 전에 App Store에서 해지해 주세요.",
  priceUnavailable: "스토어에서 구독 가격을 불러오지 못했어요.",
  purchaseSuccess: "알뜰 plus가 활성화되었어요.",
  restoreAction: "구매 복원",
  restoreError: "구매 내역을 복원하지 못했어요. 잠시 후 다시 시도해 주세요.",
  restoreSuccess: "구매 내역을 복원했어요. 알뜰 plus 이용 중입니다.",
  screenTitle: "알뜰 plus",
  sharedLedgerLimitDescription: "Free 플랜 한도에 도달했어요.",
  statusLabel: "현재 플랜",
} as const;
