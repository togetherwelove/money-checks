export const PromotionConfig = {
  rpc: "get_app_operations",
  revisionTable: "app_settings_revision",
  cachePrefix: "money-checks.operations",
  subscriptionWaitMs: 350,
  revisionDebounceMs: 120,
  guideCacheMs: 7 * 24 * 60 * 60_000,
  retryMs: 60_000,
  requestTimeoutMs: 2_000,
  refreshIntervalMs: 15 * 60_000,
  maxTitle: 80,
  maxDescription: 240,
  maxDetail: 140,
  campaignPattern: /^[a-z0-9][a-z0-9_-]{0,63}$/,
  releasePattern: /^[0-9]{1,6}([.][0-9]{1,6}){2}$/,
  revisionPattern: /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i,
} as const;

export const ChatGptLaunchCampaign = {
  id: "chatgpt-plugin",
  lastVersion: "1.2.10",
} as const;

export const PromotionPlacements = [
  "launch_popup",
  "menu_banner",
  "plus_intro",
  "plus_no_ads",
  "plus_books",
  "plus_members",
  "plus_chatgpt",
  "service_notice",
  "update_prompt",
] as const;

export type PromotionPlacement = (typeof PromotionPlacements)[number];
export type Audience = "guest" | "plus" | "free";
export type AppEnvironment = "preview" | "production";

export type PromotionCopy = {
  title: string;
  description: string;
  endsAt: number | null;
};

export type LaunchPromotion = PromotionCopy & {
  campaignId: string;
  example?: string;
  path?: string;
  onShown?: () => void;
  hiddenKey?: string;
};

export type Campaign = LaunchPromotion & {
  placement: PromotionPlacement;
  audience: Audience | "all";
  hideIfConnected: boolean;
  frequency: "always" | "daily" | "once";
  maxViews: number | null;
  latestVersion?: string;
};

export type AppPromotions = Partial<Record<PromotionPlacement, Campaign>>;

export const NoticeCopy = {
  update: "스토어에서 업데이트",
  dismiss: "안내 닫기",
  failed: "스토어를 열지 못했어요. 잠시 후 다시 시도해 주세요.",
} as const;
