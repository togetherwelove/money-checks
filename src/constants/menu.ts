import { HeaderActionUi } from "./headerActions";
import { AppLayout } from "./layout";
import { AppFontSize, AppLineHeight } from "./typography";

export const MenuCopy = {
  sections: {
    account: "내 계정",
    ledger: "가계부",
    settings: "설정",
    support: "이용 및 지원",
  },
} as const;

export const FooterTabBarUi = {
  todayLabel: "오늘",
  buttonSize: HeaderActionUi.buttonSize,
  iconSize: 24,
  labelFontSize: AppFontSize.label,
  labelLineHeight: AppLineHeight.label,
  horizontalInset: AppLayout.screenPadding * 2,
  bottomGap: AppLayout.screenPadding,
  contentBottomGap: 12,
  disabledOpacity: 0.45,
  pressedOpacity: HeaderActionUi.pressedOpacity,
} as const;
