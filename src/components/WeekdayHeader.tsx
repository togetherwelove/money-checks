import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { StyleSheet, Text, View } from "react-native";

import { getCalendarDayUi } from "../constants/calendarDay";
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
            style={[styles.weekdayText, getWeekendTextStyle(index, styles)]}
          >
            {label}
          </Text>
        </View>
      ))}
    </View>
  );
}

function getWeekendTextStyle(index: number, styles: ReturnType<typeof getStyles>) {
  if (index === 0) {
    return styles.sundayText;
  }

  if (index === AppMessages.weekdayLabels.length - 1) {
    return styles.saturdayText;
  }

  return null;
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
      color: colors.mutedText,
      fontSize: dayUi.weekdayFontSize,
      fontWeight: "700",
    },
    sundayText: {
      color: dayUi.sundayTextColor,
      opacity: dayUi.weekendTextOpacity,
    },
    saturdayText: {
      color: dayUi.saturdayTextColor,
      opacity: dayUi.weekendTextOpacity,
    },
  });
});
