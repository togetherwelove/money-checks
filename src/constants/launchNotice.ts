import { ChatGptLaunchCampaign } from "./appPromotions";
import { ModalCloseButtonUi } from "./modal";

export const LaunchNoticeCopy = {
  logScope: "LaunchNotice",
  hide: "다시 보지 않기",
  close: ModalCloseButtonUi.accessibilityLabel,
  saveFailed: "설정을 저장하지 못해 다음 실행 때 다시 표시될 수 있어요.",
} as const;

export function launchNoticeStorageKey(campaignId: string, preview = false) {
  if (preview) return `money-checks.promotions.preview.${campaignId}.hidden`;
  // Preserve the choice made before campaigns were managed remotely.
  return campaignId === ChatGptLaunchCampaign.id
    ? `money-checks.${campaignId}.hidden`
    : `money-checks.promotions.${campaignId}.hidden`;
}
