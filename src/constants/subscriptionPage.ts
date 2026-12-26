import { AppFontSize, AppLineHeight } from "./typography";
import { ChatGptCopy } from "./chatGptConnection";
import { SubscriptionConfig } from "./subscription";
import type { PromotionPlacement } from "./appPromotions";
import type { CategoryIconName } from "../types/category";

export const SubscriptionPageCopy = {
  planTitle: "월간 구독",
  billingSummary: "매월 자동 갱신",
  privacyAction: "개인정보 처리방침",
  termsAction: "이용약관",
} as const;

export const SubscriptionPageBenefits = [
  {
    placement: "plus_no_ads",
    icon: "eye-off",
    value: "광고 없음",
  },
  {
    placement: "plus_books",
    icon: "book-open",
    value: `${SubscriptionConfig.plusOwnedLedgerBookLimit}개`,
  },
  {
    placement: "plus_members",
    icon: "users",
    value: `${SubscriptionConfig.plusSharedMemberLimit}명`,
  },
  {
    placement: "plus_chatgpt",
    action: "chatgpt-connection",
    icon: "message-circle",
    value: ChatGptCopy.guide,
  },
] as const satisfies readonly {
  action?: "chatgpt-connection";
  icon: CategoryIconName;
  placement: PromotionPlacement;
  value: string;
}[];

export const SubscriptionPageDesign = {
  headlineFontSize: AppFontSize.display,
  headlineLineHeight: AppLineHeight.display,
  priceFontSize: AppFontSize.display,
  priceLineHeight: AppLineHeight.display,
  benefitVerticalPadding: 20,
} as const;
