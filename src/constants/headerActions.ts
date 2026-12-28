import type { ViewStyle } from "react-native";
import type { ThemeColors } from "./colorPalettes";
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

// Fade rows toward the safe area, including the space between adjacent controls.
export function scrollEdgeFade(background: string, edge: "top" | "bottom"): ViewStyle {
  return {
    position: "absolute",
    [edge]: 0,
    left: 0,
    right: 0,
    height: HeaderActionUi.buttonSize,
    backgroundImage: `linear-gradient(to ${edge}, ${background}00, ${background})`,
  };
}

// Only tint the surface so the icon and input text stay fully opaque.
export function floatingControlSurface(colors: ThemeColors) {
  return {
    backgroundColor: colors.floatingControlSurface,
    boxShadow: [
      {
        offsetX: 0,
        offsetY: AppLayout.dividerWidth,
        blurRadius: AppLayout.compactGap,
        color: colors.overlay,
      },
    ],
  };
}
