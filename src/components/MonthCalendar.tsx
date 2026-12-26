import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { memo, useCallback, useMemo } from "react";
import { Pressable, type StyleProp, StyleSheet, Text, type TextStyle, View } from "react-native";

import { getCalendarDayUi, isWeekendColumn } from "../constants/calendarDay";
import {
  CalendarHeatmapCopy,
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
  type ExpenseMarker,
  formatCalendarHeatmapLevel,
} from "../constants/calendarHeatmap";
import {
  type CalendarHeatmapTone,
  getCalendarHeatmapPalette,
} from "../constants/calendarHeatmapPalette";
import { ExpenseTextColorModes } from "../constants/expenseTextColor";
import { getAppColors } from "../constants/colors";
import type { AppColorScheme } from "../constants/theme";
import { AppLayout } from "../constants/layout";
import { useExpenseTextColor } from "../contexts/ExpenseTextColorContext";
import type { CalendarDay } from "../types/ledger";
import { CalendarAmountTypography } from "../constants/typography";
import { calendarDayLabels } from "./monthCalendarPager/calendarDayLabels";
import { buildMonthHeatmap, collectDailyExpenses } from "../utils/calendarHeatmap";
import {
  CALENDAR_AMOUNT_SPACE_HEIGHT,
  CALENDAR_AMOUNT_PADDING_VERTICAL,
  CALENDAR_DAY_CELL_BORDER_WIDTH,
  CALENDAR_DAY_CONTENT_GAP,
  CALENDAR_DAY_NUMBER_BORDER_WIDTH,
  CALENDAR_DAY_NUMBER_HEIGHT,
  CALENDAR_DAY_NUMBER_LINE_HEIGHT,
  CALENDAR_DAY_NUMBER_PADDING_VERTICAL,
  CALENDAR_DAY_NUMBER_WIDTH,
  CALENDAR_WEEK_DIVIDER_WIDTH,
  CalendarHeatmapSelection,
  CalendarTodayBadge,
} from "./monthCalendarPager/calendarLayout";
import { CompactTextProps, OneLineTextFitProps } from "../constants/textLayout";
import { getVisibleCalendarWeeks } from "./monthCalendarPager/calendarWeekCount";
import type { CalendarSelection } from "./monthCalendarPager/monthCalendarPagerTypes";

type MonthCalendarProps = CalendarSelection & {
  days: CalendarDay[];
  scheme?: AppColorScheme;
  heatmapMode: CalendarHeatmapMode;
  isReadOnlyDueToPlanLimit?: boolean;
  onSelectDate: (isoDate: string) => void;
};

function MonthCalendarComponent({
  days,
  heatmapMode,
  isReadOnlyDueToPlanLimit = false,
  onSelectDate,
  selectedDate,
  selectedWeekRef,
  scheme: previewScheme,
}: MonthCalendarProps) {
  const appScheme = useAppTheme();
  const scheme = previewScheme ?? appScheme;
  const styles = getStyles(scheme);
  const visibleWeeks = useMemo(() => getVisibleCalendarWeeks(days), [days]);
  const markers = useMemo(
    () =>
      heatmapMode === CalendarHeatmapModes.off
        ? undefined
        : buildMonthHeatmap(collectDailyExpenses(days), heatmapMode),
    [days, heatmapMode],
  );
  const handleSelectDate = useCallback(
    (isoDate: string) => {
      onSelectDate(isoDate);
    },
    [onSelectDate],
  );

  return (
    <View style={[styles.container, isReadOnlyDueToPlanLimit ? styles.readOnlyContainer : null]}>
      <View style={styles.grid}>
        {visibleWeeks.map((week, weekIndex) => (
          <View
            key={week.map((day) => day.isoDate).join(":")}
            ref={
              selectedWeekRef && week.some((day) => day.isoDate === selectedDate)
                ? selectedWeekRef
                : undefined
            }
            style={[styles.weekRow, weekIndex > 0 && styles.weekDivider]}
          >
            {week.map((day, column) => (
              <View key={day.isoDate} style={styles.daySlot}>
                <DayCell
                  day={day}
                  isWeekend={isWeekendColumn(column)}
                  scheme={scheme}
                  marker={markers?.get(Number(day.dayNumber))}
                  heatmapMode={heatmapMode}
                  isReadOnlyDueToPlanLimit={isReadOnlyDueToPlanLimit}
                  isSelected={day.isoDate === selectedDate}
                  onSelectDate={handleSelectDate}
                />
              </View>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

export const MonthCalendar = memo(MonthCalendarComponent);

const DayCell = memo(function DayCell({
  day,
  isWeekend,
  marker,
  heatmapMode,
  scheme,
  isReadOnlyDueToPlanLimit,
  isSelected,
  onSelectDate,
}: {
  day: CalendarDay;
  isWeekend: boolean;
  marker?: ExpenseMarker;
  heatmapMode: CalendarHeatmapMode;
  scheme: AppColorScheme;
  isReadOnlyDueToPlanLimit: boolean;
  isSelected: boolean;
  onSelectDate: (isoDate: string) => void;
}) {
  const styles = getStyles(scheme);
  const handlePress = useCallback(() => {
    onSelectDate(day.isoDate);
  }, [day.isoDate, onSelectDate]);

  if (!day.isCurrentMonth) {
    return (
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={styles.dayCell}
      >
        <View style={styles.dayContent}>
          <View style={styles.dayNumberWrap} />
          <View style={styles.amounts} />
        </View>
      </View>
    );
  }

  const labels = calendarDayLabels(day);
  const shouldTintWeekend = isWeekend && !isSelected && !day.isToday;
  const palette = getCalendarHeatmapPalette(heatmapMode, scheme);
  const tone = palette?.toneFor(marker);
  const todayPalette = day.isToday ? (tone ?? palette) : undefined;
  const highlightExpense = marker === CalendarHeatmapModes.highlight;
  const dimDay = isReadOnlyDueToPlanLimit && !tone;
  const readOnlyText = dimDay ? styles.readOnlyText : null;

  return (
    <Pressable
      onPress={handlePress}
      accessibilityRole="button"
      accessibilityLabel={labels.accessibilityLabel}
      accessibilityState={{ selected: isSelected }}
      accessibilityHint={
        typeof marker === "number"
          ? formatCalendarHeatmapLevel(marker)
          : highlightExpense
            ? CalendarHeatmapCopy.highlight.label
            : undefined
      }
      style={[
        styles.dayCell,
        tone?.cell,
        isSelected &&
          !palette &&
          (day.isToday ? styles.selectedTodayDayCell : styles.selectedDayCell),
        dimDay && styles.readOnlyDayCell,
      ]}
    >
      {isSelected && palette ? (
        <View pointerEvents="none" style={styles.heatmapSelection}>
          {tone?.needsSelectionInset ? <View style={styles.selectionInset} /> : null}
        </View>
      ) : null}
      <View style={styles.dayContent}>
        <View style={styles.dayNumberWrap}>
          {todayPalette ? (
            <View
              pointerEvents="none"
              style={[
                styles.todayBadge,
                day.dayNumber.length > 1 && styles.todayCapsule,
                todayPalette.todayBadge,
              ]}
            />
          ) : null}
          <Text
            {...CompactTextProps}
            style={[
              styles.dayNumber,
              tone?.text,
              shouldTintWeekend && (tone?.weekend ?? styles.weekendNumber),
              isSelected && !tone && styles.selectedDayNumber,
              day.isToday && styles.todayNumber,
              !isSelected && readOnlyText,
              todayPalette && styles.todayBadgeNumber,
              todayPalette?.todayText,
            ]}
          >
            {day.dayNumber}
          </Text>
        </View>
        <DayAmountLines
          labels={labels}
          styles={styles}
          readOnlyText={readOnlyText}
          highlightExpense={highlightExpense}
          tone={tone}
        />
      </View>
    </Pressable>
  );
});

type CalendarStyles = ReturnType<typeof getStyles>;

function DayAmountLines({
  labels,
  styles,
  readOnlyText,
  highlightExpense,
  tone,
}: {
  labels: ReturnType<typeof calendarDayLabels>;
  styles: CalendarStyles;
  readOnlyText: TextStyle | null;
  highlightExpense: boolean;
  tone?: CalendarHeatmapTone;
}) {
  const { mode } = useExpenseTextColor();
  const expenseStyle =
    mode === ExpenseTextColorModes.expense ? styles.expenseText : styles.standardText;

  return (
    <View style={styles.amounts}>
      <AmountLine
        styles={styles}
        amount={labels.income}
        prefix="+"
        textStyle={tone?.income ?? readOnlyText ?? styles.incomeText}
      />
      <AmountLine
        styles={styles}
        amount={labels.expense}
        prefix="-"
        textStyle={
          highlightExpense
            ? styles.highlightedExpense
            : (tone?.text ?? readOnlyText ?? expenseStyle)
        }
      />
    </View>
  );
}

function AmountLine({
  amount,
  styles,
  prefix,
  textStyle,
}: {
  amount: string;
  styles: CalendarStyles;
  prefix: string;
  textStyle: StyleProp<TextStyle>;
}) {
  if (!amount) {
    return (
      <Text
        {...CompactTextProps}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[styles.amountText, styles.emptyAmountLine]}
      >
        {" "}
      </Text>
    );
  }

  const label = `${prefix}${amount}`;
  return (
    <Text
      {...OneLineTextFitProps}
      minimumFontScale={
        label.length > CalendarAmountTypography.maxRegularCharacters
          ? CalendarAmountTypography.longAmountMinimumScale
          : OneLineTextFitProps.minimumFontScale
      }
      style={[styles.amountText, textStyle]}
    >
      {label}
    </Text>
  );
}

const getStyles = createThemeValue((scheme: AppColorScheme) => {
  const colors = getAppColors(scheme);
  const dayUi = getCalendarDayUi(scheme);
  return StyleSheet.create({
    container: {
      width: "100%",
    },
    readOnlyContainer: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      backgroundColor: colors.surfaceMuted,
    },
    grid: {
      width: "100%",
    },
    weekRow: {
      flexDirection: "row",
      paddingHorizontal: AppLayout.screenPadding,
    },
    daySlot: {
      flex: 1,
    },
    dayCell: {
      position: "relative",
      borderWidth: CALENDAR_DAY_CELL_BORDER_WIDTH,
      borderColor: colors.transparent,
    },
    selectedDayCell: {
      borderColor: colors.primary,
    },
    selectedTodayDayCell: {
      borderColor: colors.accent,
    },
    heatmapSelection: {
      position: "absolute",
      inset: -CALENDAR_DAY_CELL_BORDER_WIDTH,
      borderWidth: CalendarHeatmapSelection.borderWidth,
      borderColor: colors.primary,
    },
    selectionInset: {
      flex: 1,
      borderWidth: CalendarHeatmapSelection.insetWidth,
      borderColor: colors.screenBackground,
    },
    readOnlyDayCell: {
      opacity: dayUi.readOnlyDayOpacity,
    },
    weekDivider: {
      borderTopColor: colors.border,
      borderTopWidth: CALENDAR_WEEK_DIVIDER_WIDTH,
    },
    dayContent: {
      alignItems: "center",
      justifyContent: "center",
      gap: CALENDAR_DAY_CONTENT_GAP,
    },
    dayNumberWrap: {
      position: "relative",
      alignItems: "center",
      minHeight: CALENDAR_DAY_NUMBER_HEIGHT,
      justifyContent: "center",
      width: "100%",
    },
    dayNumber: {
      minWidth: CALENDAR_DAY_NUMBER_HEIGHT,
      maxWidth: CALENDAR_DAY_NUMBER_WIDTH,
      color: colors.text,
      borderWidth: CALENDAR_DAY_NUMBER_BORDER_WIDTH,
      borderColor: colors.transparent,
      paddingHorizontal: 0,
      paddingVertical: CALENDAR_DAY_NUMBER_PADDING_VERTICAL,
      fontSize: dayUi.dayNumberFontSize,
      lineHeight: CALENDAR_DAY_NUMBER_LINE_HEIGHT,
      includeFontPadding: false,
      textAlignVertical: "center",
      fontWeight: "800",
      textAlign: "center",
    },
    todayNumber: {
      color: colors.accent,
    },
    todayBadge: {
      position: "absolute",
      height: CalendarTodayBadge.height,
      aspectRatio: 1,
      maxWidth: "100%",
      borderRadius: AppLayout.calendarCellRadius,
    },
    todayCapsule: { aspectRatio: CalendarTodayBadge.capsuleAspectRatio },
    todayBadgeNumber: { fontSize: CalendarTodayBadge.fontSize },
    selectedDayNumber: {
      color: colors.primary,
    },
    readOnlyText: {
      color: colors.mutedText,
    },
    weekendNumber: { color: dayUi.weekendTextColor },
    amounts: {
      width: "100%",
      alignItems: "center",
      gap: 0,
      minHeight: CALENDAR_AMOUNT_SPACE_HEIGHT,
      paddingVertical: CALENDAR_AMOUNT_PADDING_VERTICAL,
    },
    emptyAmountLine: {
      color: colors.transparent,
    },
    amountText: {
      maxWidth: "100%",
      fontSize: dayUi.amountFontSize,
      lineHeight: dayUi.amountLineHeight,
      includeFontPadding: false,
      textAlignVertical: "center",
      letterSpacing: -0.2,
      fontWeight: "600",
      textAlign: "center",
    },
    standardText: { color: colors.text },
    expenseText: { color: colors.expense },
    highlightedExpense: {
      width: "100%",
      borderRadius: AppLayout.compactGap,
      overflow: "hidden",
      backgroundColor: colors.calendarExpenseHighlight,
      color: colors.onCalendarExpenseHighlight,
      fontWeight: "700",
    },
    incomeText: {
      color: colors.income,
    },
  });
});
