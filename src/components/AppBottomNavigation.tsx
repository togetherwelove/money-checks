import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAppColors } from "../constants/colors";
import { AppLayout } from "../constants/layout";
import { FooterTabBarUi as Ui } from "../constants/menu";
import { OneLineTextFitProps } from "../constants/textLayout";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { buildFooterTabs } from "../lib/footerTabs";
import { tutorialTargets } from "../lib/tutorialTargets";
import type { AppBottomNavigationProps } from "./AppBottomNavigation.types";
import { AppFooterTabBar } from "./AppFooterTabBar";
import { FooterButton } from "./FooterGlass";
import { LedgerEntryAddButton } from "./LedgerEntryAddButton";

const tabs = buildFooterTabs();

export function AppBottomNavigation({
  activeScreen,
  disabled,
  entryAppend,
  isTodaySelected,
  onSelect,
  onLayout,
}: AppBottomNavigationProps) {
  useAppTheme();
  const styles = getStyles();
  const { bottom, left, right } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const available = width - left - right;
  const compact = available < Ui.compactWidth || fontScale > 1;
  const todayDisabled = disabled || isTodaySelected;
  const today = (
    <FooterButton
      standalone={!entryAppend}
      accessibilityLabel={Ui.todayLabel}
      disabled={todayDisabled}
      onPress={() => onSelect("calendar")}
      style={entryAppend && compact ? styles.compactToday : styles.today}
    >
      <Text {...OneLineTextFitProps} style={styles.label}>
        {Ui.todayLabel}
      </Text>
    </FooterButton>
  );
  const shortcuts = activeScreen ? (
    <AppFooterTabBar
      today={entryAppend ? today : undefined}
      activeScreen={activeScreen}
      tabs={tabs}
      disabled={disabled}
      onSelectTab={onSelect}
    />
  ) : null;

  return (
    <View
      pointerEvents="box-none"
      onLayout={onLayout}
      style={[
        styles.root,
        { paddingBottom: activeScreen ? Math.max(bottom, Ui.bottomGap) : bottom },
        entryAppend && available < Ui.narrowWidth && styles.narrow,
      ]}
    >
      {activeScreen ? (
        entryAppend ? (
          <>
            <View {...tutorialTargets.tabs}>{shortcuts}</View>
            <LedgerEntryAddButton
              {...entryAppend}
              compact={compact}
              disabled={disabled || entryAppend.disabled}
            />
          </>
        ) : (
          <>
            {today}
            {shortcuts}
          </>
        )
      ) : null}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    root: {
      position: "absolute",
      left: 0,
      right: 0,
      bottom: 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: Ui.groupGap,
      paddingHorizontal: Ui.horizontalInset,
    },
    narrow: { paddingHorizontal: AppLayout.screenPadding },
    today: { paddingHorizontal: Ui.todayHorizontalPadding },
    compactToday: { paddingHorizontal: AppLayout.listItemGap },
    label: {
      color: getAppColors().text,
      fontSize: Ui.labelFontSize,
      lineHeight: Ui.labelLineHeight,
      fontWeight: "600",
    },
  }),
);
