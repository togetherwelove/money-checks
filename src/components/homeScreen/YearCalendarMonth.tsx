import { memo, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type CalendarHeatmapMode, CalendarHeatmapModes } from "../../constants/calendarHeatmap";
import { getCalendarHeatmapPalette } from "../../constants/calendarHeatmapPalette";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { formatMonthLabel, formatYearMonthLabel } from "../../constants/ledgerDisplay";
import { AppFontSize } from "../../constants/typography";
import { YearCalendarCopy as Copy, YearCalendarUi as Ui } from "../../constants/yearCalendar";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { buildMonthHeatmap, type DailyExpenses } from "../../utils/calendarHeatmap";
import { type buildYearMonths, getMonthPosition, type YearGrid } from "../../utils/yearCalendar";

type Props = {
  month: ReturnType<typeof buildYearMonths>[number];
  heatmap?: DailyExpenses;
  heatmapMode: CalendarHeatmapMode;
  grid: YearGrid;
  today: number | null;
  onPress: (date: Date) => void;
};

export const YearCalendarMonth = memo(function YearCalendarMonth({
  month: { date, days },
  heatmap,
  heatmapMode,
  grid,
  today,
  onPress,
}: Props) {
  const scheme = useAppTheme();
  const styles = getStyles();
  const markers = useMemo(
    () => heatmap && buildMonthHeatmap(heatmap, heatmapMode),
    [heatmap, heatmapMode],
  );
  const palette = getCalendarHeatmapPalette(heatmapMode, scheme);
  const todayTone = today ? palette?.toneFor(markers?.get(today)) : undefined;
  const selection = todayTone ?? palette;
  const firstSlot = date.getDay();
  const cell = (day: number) => grid.cells[firstSlot + day - 1];
  const label = formatYearMonthLabel(date);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={today ? Copy.monthWithToday(label, today) : label}
      accessibilityHint={Copy.openMonth}
      onPress={() => onPress(date)}
      style={({ pressed }) => [
        styles.month,
        getMonthPosition(grid, date.getMonth()),
        { width: grid.width, height: grid.height },
        pressed && styles.pressed,
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[styles.title, grid.monthTitle, today !== null && styles.currentMonth]}
      >
        {formatMonthLabel(date)}
      </Text>
      {today ? (
        <View style={[styles.marker, cell(today), todayTone?.cell]}>
          <View style={[grid.marker, styles.today, selection?.todayBadge]} />
        </View>
      ) : null}
      {days.map((day) => {
        const marker = markers?.get(day);
        const tone = palette?.toneFor(marker);
        return (
          <Text
            key={day}
            allowFontScaling={false}
            style={[
              styles.day,
              cell(day),
              grid.dayText,
              day !== today && tone?.cell,
              tone?.text,
              marker === CalendarHeatmapModes.highlight && styles.highlightedDay,
              day === today && styles.todayText,
              day === today && selection?.todayText,
            ]}
          >
            {day}
          </Text>
        );
      })}
    </Pressable>
  );
});

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    month: { position: "absolute", borderRadius: AppLayout.groupRadius },
    pressed: { backgroundColor: getAppColors().surfaceStrong },
    title: {
      paddingLeft: Ui.tilePadding,
      color: getAppColors().text,
      fontSize: AppFontSize.body,
      includeFontPadding: false,
      fontWeight: "700",
    },
    currentMonth: { color: getAppColors().calendarToday },
    day: {
      position: "absolute",
      textAlign: "center",
      includeFontPadding: false,
      color: getAppColors().text,
      fontVariant: ["tabular-nums"],
    },
    marker: { position: "absolute", alignItems: "center", justifyContent: "center" },
    today: { backgroundColor: getAppColors().calendarToday },
    highlightedDay: { color: getAppColors().calendarExpenseHighlight, fontWeight: "800" },
    todayText: { color: getAppColors().screenBackground, fontWeight: "600" },
  }),
);
