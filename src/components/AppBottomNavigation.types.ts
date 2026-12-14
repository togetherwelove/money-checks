import type { LayoutChangeEvent } from "react-native";
import type { FooterTabScreen } from "../lib/footerTabs";

export type AppBottomNavigationProps = {
  activeScreen: FooterTabScreen | null;
  disabled: boolean;
  isTodaySelected: boolean;
  onSelect: (screen: FooterTabScreen) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};
