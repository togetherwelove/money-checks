import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAppColors } from "../constants/colors";
import { FooterTabBarUi } from "../constants/menu";
import { AppLayout } from "../constants/layout";
import { ResponsiveLayout } from "../constants/responsiveLayout";
import { buildFooterTabs } from "../lib/footerTabs";
import type { AppBottomNavigationProps } from "./AppBottomNavigation.types";
import { AppFooterTabBar } from "./AppFooterTabBar";

const tabs = buildFooterTabs();

export function AppBottomNavigation({
  activeScreen,
  badges,
  disabled,
  sidebar,
  onSelect,
  onLayout,
}: AppBottomNavigationProps) {
  const styles = getStyles();
  useAppTheme();
  const insets = useSafeAreaInsets();
  const selected = tabs.find((tab) => tab.targetScreen === activeScreen)?.targetScreen ?? null;
  return (
    <View
      onLayout={onLayout}
      style={[styles.root, { paddingBottom: insets.bottom }, sidebar && styles.sidebar]}
    >
      <View style={styles.tabs}>
        <AppFooterTabBar
          activeScreen={selected}
          badgedScreens={badges}
          tabs={tabs}
          disabled={disabled}
          sidebar={sidebar}
          onSelectTab={(screen) => {
            if (!disabled) onSelect(screen);
          }}
        />
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    root: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: getAppColors().screenBackground,
      paddingHorizontal: FooterTabBarUi.barHorizontalInset,
    },
    tabs: { flex: 1 },
    sidebar: {
      width: ResponsiveLayout.webSidebarWidth,
      alignItems: "stretch",
      backgroundColor: getAppColors().surfaceMuted,
      borderEndWidth: AppLayout.dividerWidth,
      borderColor: getAppColors().border,
      padding: AppLayout.screenPadding,
    },
  }),
);
