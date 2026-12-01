import { Pressable, StyleSheet, Text, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { HomeScreenCopy } from "../../constants/home";
import { AppLayout } from "../../constants/layout";
import { AppFontSize } from "../../constants/typography";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { MaterialCommunityIcons } from "../AppIcons";
import type { HomeCalendarTitleProps } from "./HomeCalendarTitle";

export function HomeCalendarTitle({
  children,
  monthLabel,
  onMoveMonth,
  onToday,
}: HomeCalendarTitleProps) {
  useAppTheme();
  const styles = getStyles();

  return (
    <View style={styles.row}>
      <View style={styles.title}>
        {children ?? <Text style={styles.month}>{monthLabel}</Text>}
      </View>
      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={HomeScreenCopy.previousMonth}
          onPress={() => onMoveMonth(-1)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons
            name="chevron-left"
            size={AppFontSize.title}
            color={getAppColors().text}
          />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={HomeScreenCopy.todayAccessibilityLabel}
          onPress={onToday}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <Text style={styles.label}>{HomeScreenCopy.todayAction}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={HomeScreenCopy.nextMonth}
          onPress={() => onMoveMonth(1)}
          style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        >
          <MaterialCommunityIcons
            name="chevron-right"
            size={AppFontSize.title}
            color={getAppColors().text}
          />
        </Pressable>
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: AppLayout.compactGap,
      marginBottom: AppLayout.screenPadding,
    },
    title: { flex: 1, minWidth: 0 },
    month: { color: getAppColors().text, fontSize: AppFontSize.label, fontWeight: "700" },
    actions: { flexDirection: "row", gap: AppLayout.compactGap },
    button: {
      justifyContent: "center",
      alignItems: "center",
      padding: AppLayout.screenPadding,
      backgroundColor: getAppColors().surfaceMuted,
      borderRadius: AppLayout.groupRadius,
    },
    pressed: { backgroundColor: getAppColors().surfaceStrong },
    label: { color: getAppColors().text, fontSize: AppFontSize.caption, fontWeight: "700" },
  }),
);
