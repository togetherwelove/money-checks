import { Pressable, StyleSheet, View } from "react-native";
import { getAppColors } from "../constants/colors";
import {
  HeaderActions,
  type HeaderActionScreen,
  HeaderActionUi as Ui,
} from "../constants/headerActions";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { Feather } from "./AppIcons";
import { HeaderGlass } from "./HeaderGlass";

type Props = {
  badges?: readonly HeaderActionScreen[];
  onSearch: () => void;
  onMenu: () => void;
};

export function PrimaryHeaderActions({ badges, onSearch, onMenu }: Props) {
  useAppTheme();
  const styles = getStyles();
  return (
    <View style={styles.row}>
      <HeaderGlass />
      {HeaderActions.map(({ screen, icon, label, unread }) => {
        const hasBadge = badges?.includes(screen);
        return (
          <Pressable
            key={screen}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityValue={hasBadge ? { text: unread } : undefined}
            onPress={screen === "all-entries" ? onSearch : onMenu}
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
          >
            <Feather name={icon} size={Ui.iconSize} color={getAppColors().text} />
            {hasBadge ? <View pointerEvents="none" style={styles.badge} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    row: { flexDirection: "row", alignItems: "center" },
    button: {
      width: Ui.buttonSize,
      height: Ui.buttonSize,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: { opacity: Ui.pressedOpacity },
    badge: {
      position: "absolute",
      top: Ui.badgeInset,
      right: Ui.badgeInset,
      width: Ui.badgeSize,
      height: Ui.badgeSize,
      borderRadius: Ui.badgeSize / 2,
      backgroundColor: getAppColors().expense,
    },
  }),
);
