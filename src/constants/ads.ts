import { AppFontSize, AppLineHeight } from "./typography";
import { AppLayout } from "./layout";

export const BannerAdLayout = {
  // BannerAdSize.BANNER is 320 x 50 density-independent pixels.
  width: 320,
  height: 50,
} as const;

export const AdMobBannerConfig = {
  androidAdUnitId: process.env.EXPO_PUBLIC_ADMOB_ANDROID_BANNER_AD_UNIT_ID ?? "",
  iosAdUnitId: process.env.EXPO_PUBLIC_ADMOB_IOS_BANNER_AD_UNIT_ID ?? "",
} as const;

export const AdMobInterstitialConfig = {
  androidAdUnitId: process.env.EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_AD_UNIT_ID ?? "",
  iosAdUnitId: process.env.EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_AD_UNIT_ID ?? "",
} as const;

export const InterstitialAdTiming = {
  loadTimeoutMs: 10_000,
  openTimeoutMs: 5_000,
  loadRetryDelayMs: 30_000,
} as const;

export const AdMobNativeConfig = {
  androidAdUnitId: process.env.EXPO_PUBLIC_ADMOB_ANDROID_NATIVE_AD_UNIT_ID ?? "",
  iosAdUnitId: process.env.EXPO_PUBLIC_ADMOB_IOS_NATIVE_AD_UNIT_ID ?? "",
} as const;

export const AdInterstitialPlacement = {
  annualReportDownload: "annual-report-download",
  dailyFirstEntrySave: "daily-first-entry-save",
  joinRequestSend: "join-request-send",
  shareCodeCopy: "share-code-copy",
} as const;

export type AdInterstitialPlacementKey =
  (typeof AdInterstitialPlacement)[keyof typeof AdInterstitialPlacement];

export const DisplayAdPlacement = {
  calendar: "calendar-banner",
  charts: "chart-banner",
  entries: "entries-native",
} as const;

export const AdPlacements = [
  ...Object.values(DisplayAdPlacement),
  ...Object.values(AdInterstitialPlacement),
];
export type AdPlacement = (typeof AdPlacements)[number];
export type AdPolicy = { cooldownMs: number; entryInterval: number };
export type AdPolicies = Partial<Record<AdPlacement, AdPolicy>>;

export const NativeAdListConfig = {
  entryInterval: 10,
  sponsoredLabel: "광고 ",
} as const;

export const NativeAdCardUi = {
  stackedWidthThreshold: 360,
  stackedFontScaleThreshold: 1.3,
  stackedHeadlineReservedLines: 2,
  stackedBodyReservedLines: 3,
  callToActionLineHeight: AppLineHeight.caption,
  callToActionPaddingVertical: 6,
  callToActionGap: 4,
  callToActionIconButtonSize: 32,
  callToActionIconSize: 15,
  callToActionIconBorderRadius: 16,
  callToActionPaddingHorizontal: 10,
  callToActionTextFontSize: AppFontSize.caption,
  callToActionTextMaxWidth: 72,
  contentPaddingHorizontal: AppLayout.screenPadding,
  contentPaddingVertical: 6,
  contentGap: 8,
  headerAdChoicesReservedWidth: 56,
  iconBorderRadius: 8,
  iconSize: 38,
  minHeight: 54,
  primaryRowGap: 8,
  bodyFontSize: AppFontSize.caption,
  bodyMaxLines: 2,
  bodyLineHeight: AppLineHeight.caption,
  headlineFontSize: AppFontSize.body,
  headlineLineHeight: AppLineHeight.body,
  sponsoredLabelFontSize: AppFontSize.caption,
  textBlockGap: 2,
} as const;

export const AdTrackingPermissionCopy = {
  title: "앱 추적 권한 허용하기",
  request: "추적 허용",
  settings: "설정 열기",
  status: {
    authorized: "허용됨",
    "not-determined": "요청 전",
    unavailable: "사용 불가",
    denied: "허용 안 됨",
  },
} as const;
