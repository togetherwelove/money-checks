import { memo, useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { CalendarHeatmapMode } from "../../constants/calendarHeatmap";
import { getAppColors } from "../../constants/colors";
import { formatYearLabel } from "../../constants/ledgerDisplay";
import { CompactTextProps } from "../../constants/textLayout";
import { CalendarYearTypography } from "../../constants/typography";
import { YearCalendarUi } from "../../constants/yearCalendar";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { getMonthKey } from "../../utils/calendar";
import type { YearExpenses } from "../../utils/calendarHeatmap";
import { buildYearMonths, getDayInMonth, type YearGrid } from "../../utils/yearCalendar";
import { YearCalendarMonth } from "./YearCalendarMonth";

type Props = {
  year: number;
  heatmap?: YearExpenses;
  heatmapMode: CalendarHeatmapMode;
  grid: YearGrid;
  today: Date;
  onSelectMonth: (month: Date) => void;
};

export const YearCalendarSection = memo(function YearCalendarSection({
  year,
  heatmap,
  heatmapMode,
  grid,
  today,
  onSelectMonth,
}: Props) {
  useAppTheme();
  const styles = getStyles();
  const months = useMemo(() => buildYearMonths(year), [year]);
  return (
    <View style={{ height: grid.contentHeight }}>
      <View style={styles.heading}>
        <Text
          {...CompactTextProps}
          accessibilityRole="header"
          style={[styles.year, year === today.getFullYear() && styles.currentYear]}
        >
          {formatYearLabel(months[0].date)}
        </Text>
      </View>
      {months.map((month) => (
        <YearCalendarMonth
          key={month.date.getMonth()}
          month={month}
          heatmap={heatmap?.get(getMonthKey(month.date))}
          heatmapMode={heatmapMode}
          grid={grid}
          today={getDayInMonth(today, month.date)}
          onPress={onSelectMonth}
        />
      ))}
    </View>
  );
});

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    heading: {
      height: YearCalendarUi.yearHeadingHeight,
      alignItems: "center",
      justifyContent: "center",
    },
    year: {
      ...CalendarYearTypography,
      color: getAppColors().text,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
      includeFontPadding: false,
    },
    currentYear: { color: getAppColors().calendarToday },
  }),
);
