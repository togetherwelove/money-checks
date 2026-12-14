import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getAppColors } from "../constants/colors";
import { FooterTabBarUi as Ui } from "../constants/menu";
import { CompactTextProps } from "../constants/textLayout";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { buildFooterTabs } from "../lib/footerTabs";
import type { AppBottomNavigationProps } from "./AppBottomNavigation.types";
import { AppFooterTabBar } from "./AppFooterTabBar";
import { HeaderGlass } from "./HeaderGlass";

const tabs = buildFooterTabs();

export function AppBottomNavigation({
  activeScreen,
  disabled,
  isTodaySelected,
  onSelect,
  onLayout,
}: AppBottomNavigationProps) {
  useAppTheme();
  const styles = getStyles();
  const { bottom } = useSafeAreaInsets();
  const todayDisabled = disabled || isTodaySelected;
  return (
    <View
      pointerEvents="box-none"
      onLayout={onLayout}
      style={[
        styles.root,
        { paddingBottom: activeScreen ? Math.max(bottom, Ui.bottomGap) : bottom },
      ]}
    >
      {activeScreen ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={Ui.todayLabel}
            accessibilityState={{ disabled: todayDisabled }}
            disabled={todayDisabled}
            onPress={() => {
              if (!todayDisabled) onSelect("calendar");
            }}
            style={({ pressed }) => [
              styles.today,
              pressed && styles.pressed,
              todayDisabled && styles.disabled,
            ]}
          >
            <HeaderGlass />
            <Text {...CompactTextProps} numberOfLines={1} style={styles.label}>
              {Ui.todayLabel}
            </Text>
          </Pressable>
          <AppFooterTabBar
            activeScreen={activeScreen}
            tabs={tabs}
            disabled={disabled}
            onSelectTab={onSelect}
          />
        </>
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
      paddingHorizontal: Ui.horizontalInset,
    },
    today: {
      height: Ui.buttonSize,
      minWidth: Ui.buttonSize,
      paddingHorizontal: Ui.horizontalInset,
      alignItems: "center",
      justifyContent: "center",
    },
    label: {
      color: getAppColors().text,
      fontSize: Ui.labelFontSize,
      lineHeight: Ui.labelLineHeight,
      fontWeight: "600",
    },
    pressed: { opacity: Ui.pressedOpacity },
    disabled: { opacity: Ui.disabledOpacity },
  }),
);
