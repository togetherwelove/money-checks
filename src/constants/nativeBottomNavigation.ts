import { AppMessages } from "./messages";
import { AssetCopy } from "./assets";

export const NativeBottomNavigationTabs = [
  { screen: "calendar", label: AppMessages.calendarTab },
  {
    screen: "charts",
    label: AppMessages.chartScreenTitle,
    icon: "chart-pie-outline",
    selectedIcon: "chart-pie",
  },
  {
    screen: "assets",
    label: AssetCopy.title,
    icon: "bank-outline",
    selectedIcon: "bank",
  },
] as const;
