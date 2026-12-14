import { NativeBottomNavigationTabs } from "../constants/nativeBottomNavigation";

export type FooterTabScreen = (typeof NativeBottomNavigationTabs)[number]["screen"];

export function buildFooterTabs() {
  return NativeBottomNavigationTabs.filter((tab) => tab.screen !== "calendar").map((tab) => ({
    activeIcon: tab.selectedIcon,
    inactiveIcon: tab.icon,
    label: tab.label,
    targetScreen: tab.screen,
  }));
}

export type FooterTabItem = ReturnType<typeof buildFooterTabs>[number];
