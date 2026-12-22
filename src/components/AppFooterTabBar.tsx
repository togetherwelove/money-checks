import type { ReactElement } from "react";
import { StyleSheet, View } from "react-native";
import { getAppColors } from "../constants/colors";
import { AppLayout } from "../constants/layout";
import { FooterTabBarUi as Ui } from "../constants/menu";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import type { FooterTabItem, FooterTabScreen } from "../lib/footerTabs";
import { ActionCapsule } from "./ActionCapsule";
import { MaterialCommunityIcons } from "./AppIcons";
import { FooterButton } from "./FooterGlass";

type AppFooterTabBarProps = {
  today?: ReactElement;
  activeScreen: FooterTabScreen;
  disabled: boolean;
  onSelectTab: (screen: FooterTabScreen) => void;
  tabs: FooterTabItem[];
};

export function AppFooterTabBar({
  today,
  activeScreen,
  disabled,
  onSelectTab,
  tabs,
}: AppFooterTabBarProps) {
  useAppTheme();
  const colors = getAppColors();
  return (
    <ActionCapsule disabled={disabled}>
      {today}
      {today ? <View pointerEvents="none" style={getStyles().divider} /> : null}
      {tabs.map((tab) => {
        const selected = tab.targetScreen === activeScreen;
        return (
          <FooterButton
            key={tab.targetScreen}
            accessibilityLabel={tab.label}
            selected={selected}
            disabled={disabled}
            onPress={() => onSelectTab(tab.targetScreen)}
          >
            <MaterialCommunityIcons
              name={selected ? tab.activeIcon : tab.inactiveIcon}
              size={Ui.iconSize}
              color={selected ? colors.primary : colors.text}
            />
          </FooterButton>
        );
      })}
    </ActionCapsule>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    divider: {
      height: Ui.dividerHeight,
      width: AppLayout.dividerWidth,
      backgroundColor: getAppColors().border,
    },
  }),
);
