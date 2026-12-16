import { AppLineHeight } from "./typography";
export const SharedLedgerPanelUi = {
  joinRequestActionGap: 8,
  joinRequestAvatarSize: 28,
  joinRequestCardGap: 10,
  joinRequestCardPaddingVertical: 10,
  joinRequestHeaderGap: 8,
  joinRequestMetaGap: 3,
  joinRequestStatusTextLineHeight: AppLineHeight.caption,
  shareCodePreviewPrefixLength: 4,
  shareCodePreviewMask: "••••",
} as const;

export const SharedLedgerJoinRequestUi = {
  requesterFallbackInitial: "?",
} as const;
