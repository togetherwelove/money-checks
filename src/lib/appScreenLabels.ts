import type { LedgerAppScreen } from "../types/app";
import { PaymentCopy } from "../constants/paymentCopy";
import { HelpCopy } from "../constants/help";
import { AppMessages } from "../constants/messages";
import { AssetCopy } from "../constants/assets";
import { AppSettingsCopy } from "../constants/appSettings";
import { ChatGptCopy } from "../constants/chatGptConnection";

export const AppScreenLabels: Record<LedgerAppScreen, string> = {
  assets: AssetCopy.title,
  account: "계정",
  "all-entries": "전체 내역",
  "all-menu": "메뉴",
  "app-settings": "화면·표시 설정",
  "calendar-heatmap": AppSettingsCopy.heatmapTitle,
  calendar: AppMessages.calendarTab,
  charts: AppMessages.chartScreenTitle,
  "chatgpt-connection": ChatGptCopy.title,
  "contact-support": "개발자 문의",
  entry: "입출금 등록",
  help: "도움말·지원",
  "help-faq": HelpCopy.faqTitle,
  "notification-settings": "푸시 알림 설정",
  "payment-notifications": PaymentCopy.title,
  share: "가계부 공유",
  support: "개발자 후원",
  subscription: "알뜰 plus",
};

export function getAppScreenLabel(screen: LedgerAppScreen): string {
  return AppScreenLabels[screen];
}
