import { AppLayout } from "./layout";

export const HeaderActions = [
  { screen: "all-entries", icon: "search", label: "전체 내역 검색", unread: "새 내역 있음" },
  { screen: "all-menu", icon: "menu", label: "메뉴", unread: "새 참여 요청 있음" },
] as const;

export type HeaderActionScreen = (typeof HeaderActions)[number]["screen"];

export const HeaderActionUi = {
  buttonSize: AppLayout.minimumTouchSize,
  iconSize: 20,
  badgeSize: 8,
  badgeInset: AppLayout.screenPadding,
  pressedOpacity: 0.55,
} as const;
