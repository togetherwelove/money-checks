import { Pressable, StyleSheet, View } from "react-native";
import { getAppColors } from "../constants/colors";
import { FooterTabBarUi as Ui } from "../constants/menu";
import { useAppTheme } from "../hooks/useAppTheme";
import type { FooterTabItem, FooterTabScreen } from "../lib/footerTabs";
import { MaterialCommunityIcons } from "./AppIcons";
import { HeaderGlass } from "./HeaderGlass";

type AppFooterTabBarProps = {
  activeScreen: FooterTabScreen;
  disabled: boolean;
  onSelectTab: (screen: FooterTabScreen) => void;
  tabs: FooterTabItem[];
};

export function AppFooterTabBar({
  activeScreen,
  disabled,
  onSelectTab,
  tabs,
}: AppFooterTabBarProps) {
  useAppTheme();
  const colors = getAppColors();
  return (
    <View style={styles.group}>
      <HeaderGlass />
      {tabs.map((tab) => {
        const selected = tab.targetScreen === activeScreen;
        return (
          <Pressable
            key={tab.targetScreen}
            accessibilityRole="button"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected, disabled }}
            disabled={disabled}
            onPress={() => {
              if (!disabled) onSelectTab(tab.targetScreen);
            }}
            style={({ pressed }) => [
              styles.button,
              pressed && styles.pressed,
              disabled && styles.disabled,
            ]}
          >
            <MaterialCommunityIcons
              name={selected ? tab.activeIcon : tab.inactiveIcon}
              size={Ui.iconSize}
              color={selected ? colors.primary : colors.text}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  group: { flexDirection: "row", alignItems: "center" },
  button: {
    width: Ui.buttonSize,
    height: Ui.buttonSize,
    alignItems: "center",
    justifyContent: "center",
  },
  pressed: { opacity: Ui.pressedOpacity },
  disabled: { opacity: Ui.disabledOpacity },
});
