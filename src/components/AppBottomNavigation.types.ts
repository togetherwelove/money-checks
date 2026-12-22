import type { LayoutChangeEvent } from "react-native";
import type { EntryAppendAction } from "../constants/entryAppend";
import type { FooterTabScreen } from "../lib/footerTabs";

export type AppBottomNavigationProps = {
  activeScreen: FooterTabScreen | null;
  entryAppend?: EntryAppendAction;
  disabled: boolean;
  isTodaySelected: boolean;
  onSelect: (screen: FooterTabScreen) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
};
