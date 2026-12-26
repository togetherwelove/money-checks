import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { StyleSheet, Text, View } from "react-native";

import { getCalendarDayUi, isWeekendColumn } from "../constants/calendarDay";
import { getAppColors } from "../constants/colors";
import { AppMessages } from "../constants/messages";
import { CompactTextProps } from "../constants/textLayout";
import type { AppColorScheme } from "../constants/theme";
import { FullBleedPaddedHorizontalStyle } from "../constants/uiStyles";

const CELL_WIDTH = "14.2857%";

export function WeekdayHeader({ scheme }: { scheme?: AppColorScheme }) {
  const appScheme = useAppTheme();
  const styles = getStyles(scheme ?? appScheme);
  return (
    <View style={styles.weekdays}>
      {AppMessages.weekdayLabels.map((label, index) => (
        <View key={label} style={styles.weekdayCell}>
          <Text
            {...CompactTextProps}
            style={[styles.weekdayText, isWeekendColumn(index) && styles.weekendText]}
          >
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

const getStyles = createThemeValue((scheme: AppColorScheme) => {
  const colors = getAppColors(scheme);
  const dayUi = getCalendarDayUi(scheme);
  return StyleSheet.create({
    weekdays: {
      ...FullBleedPaddedHorizontalStyle,
      flexDirection: "row",
      borderBottomColor: colors.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      paddingVertical: dayUi.weekdayPaddingVertical,
    },
    weekdayCell: {
      width: CELL_WIDTH,
      alignItems: "center",
    },
    weekdayText: {
      color: colors.text,
      fontSize: dayUi.weekdayFontSize,
      fontWeight: "700",
    },
    weekendText: { color: dayUi.weekendTextColor },
  });
});
