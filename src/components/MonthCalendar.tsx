import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { memo, useCallback, useMemo } from "react";
import { Pressable, type StyleProp, StyleSheet, Text, type TextStyle, View } from "react-native";

import { getCalendarDayUi } from "../constants/calendarDay";
import { getAppColors } from "../constants/colors";
import { AppLayout } from "../constants/layout";
import { useExpenseTextColor } from "../contexts/ExpenseTextColorContext";
import type { CalendarDay } from "../types/ledger";
import { formatAmountNumber } from "../utils/amount";
import { parseIsoDate } from "../utils/calendar";
import { buildMonthHeatmap, getExpenseHeatmapStyle } from "../utils/calendarHeatmap";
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
} from "./monthCalendarPager/calendarLayout";
import { CompactTextProps } from "../constants/textLayout";
import { getVisibleCalendarWeeks } from "./monthCalendarPager/calendarWeekCount";

type MonthCalendarProps = {
  days: CalendarDay[];
  isHeatmapEnabled: boolean;
  isReadOnlyDueToPlanLimit?: boolean;
  onSelectDate: (isoDate: string) => void;
  selectedDate: string;
};

function MonthCalendarComponent({
  days,
  isHeatmapEnabled,
  isReadOnlyDueToPlanLimit = false,
  onSelectDate,
  selectedDate,
}: MonthCalendarProps) {
  const styles = getStyles();
  useAppTheme();
  const visibleWeeks = useMemo(() => getVisibleCalendarWeeks(days), [days]);
  const heatmapLevels = useMemo(
    () => (isHeatmapEnabled ? buildMonthHeatmap(days) : null),
    [days, isHeatmapEnabled],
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
            style={[styles.weekRow, getWeekDividerStyle(weekIndex)]}
          >
            {week.map((day) => (
              <View key={day.isoDate} style={styles.daySlot}>
                <DayCell
                  day={day}
                  heatmapLevel={heatmapLevels?.get(Number(day.dayNumber)) ?? 0}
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

function formatCalendarDayAmount(amount: number): string {
  return formatAmountNumber(amount);
}

const DayCell = memo(function DayCell({
  day,
  heatmapLevel,
  isReadOnlyDueToPlanLimit,
  isSelected,
  onSelectDate,
}: {
  day: CalendarDay;
  heatmapLevel: number;
  isReadOnlyDueToPlanLimit: boolean;
  isSelected: boolean;
  onSelectDate: (isoDate: string) => void;
}) {
  const styles = getStyles();
  useAppTheme();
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

  const dayOfWeek = parseIsoDate(day.isoDate).getDay();
  const isSunday = dayOfWeek === 0;
  const isSaturday = dayOfWeek === 6;
  const shouldApplyWeekendTint = !isSelected && !day.isToday;

  return (
    <Pressable
      onPress={handlePress}
      style={[
        styles.dayCell,
        getExpenseHeatmapStyle(heatmapLevel),
        isSelected ? styles.selectedDayCell : null,
        day.isToday && isSelected ? styles.selectedTodayDayCell : null,
        isReadOnlyDueToPlanLimit ? styles.readOnlyDayCell : null,
      ]}
    >
      <View style={styles.dayContent}>
        <View style={styles.dayNumberWrap}>
          <Text
            {...CompactTextProps}
            style={[
              styles.dayNumber,
              shouldApplyWeekendTint && isSunday && styles.sundayNumber,
              shouldApplyWeekendTint && isSaturday && styles.saturdayNumber,
              day.isToday && !isSelected ? styles.todayNumber : null,
              isSelected ? styles.selectedDayNumber : null,
              day.isToday && isSelected ? styles.selectedTodayNumber : null,
              isReadOnlyDueToPlanLimit && !isSelected ? styles.readOnlyDayNumber : null,
            ]}
          >
            {day.dayNumber}
          </Text>
        </View>
        <DayAmountLines day={day} isReadOnlyDueToPlanLimit={isReadOnlyDueToPlanLimit} />
      </View>
    </Pressable>
  );
});

function DayAmountLines({
  day,
  isReadOnlyDueToPlanLimit,
}: {
  day: CalendarDay;
  isReadOnlyDueToPlanLimit: boolean;
}) {
  const styles = getStyles();
  useAppTheme();
  const expenseTextStyle = useExpenseTextColor().textStyle;

  return (
    <View style={styles.amounts}>
      <AmountLine
        amount={day.income}
        isReadOnlyDueToPlanLimit={isReadOnlyDueToPlanLimit}
        prefix="+"
        textStyle={styles.incomeText}
      />
      <AmountLine
        amount={day.expense}
        isReadOnlyDueToPlanLimit={isReadOnlyDueToPlanLimit}
        prefix="-"
        textStyle={expenseTextStyle}
      />
    </View>
  );
}

function AmountLine({
  amount,
  isReadOnlyDueToPlanLimit,
  prefix,
  textStyle,
}: {
  amount: number;
  isReadOnlyDueToPlanLimit: boolean;
  prefix: string;
  textStyle: StyleProp<TextStyle>;
}) {
  const styles = getStyles();
  useAppTheme();
  if (amount <= 0) {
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

  return (
    <Text
      {...CompactTextProps}
      adjustsFontSizeToFit
      minimumFontScale={getCalendarDayUi().amountMinimumScale}
      numberOfLines={1}
      style={[
        styles.amountText,
        textStyle,
        isReadOnlyDueToPlanLimit ? styles.readOnlyAmountText : null,
      ]}
    >
      {`${prefix}${formatCalendarDayAmount(amount)}`}
    </Text>
  );
}

function getWeekDividerStyle(weekIndex: number) {
  return weekIndex > 0 ? getStyles().weekDivider : null;
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    container: {
      width: "100%",
    },
    readOnlyContainer: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderColor: getAppColors().border,
      backgroundColor: getAppColors().surfaceMuted,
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
      borderColor: getAppColors().transparent,
    },
    selectedDayCell: {
      borderColor: getAppColors().primary,
    },
    selectedTodayDayCell: {
      borderColor: getAppColors().accent,
    },
    readOnlyDayCell: {
      opacity: getCalendarDayUi().readOnlyDayOpacity,
    },
    weekDivider: {
      borderTopColor: getAppColors().border,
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
      width: CALENDAR_DAY_NUMBER_WIDTH,
    },
    dayNumber: {
      color: getAppColors().text,
      borderWidth: CALENDAR_DAY_NUMBER_BORDER_WIDTH,
      borderColor: getAppColors().transparent,
      paddingHorizontal: 0,
      paddingVertical: CALENDAR_DAY_NUMBER_PADDING_VERTICAL,
      borderRadius: 999,
      fontSize: getCalendarDayUi().dayNumberFontSize,
      lineHeight: CALENDAR_DAY_NUMBER_LINE_HEIGHT,
      includeFontPadding: false,
      textAlignVertical: "center",
      fontWeight: "800",
      textAlign: "center",
    },
    todayNumber: {
      color: getAppColors().accent,
    },
    selectedDayNumber: {
      color: getAppColors().primary,
    },
    selectedTodayNumber: {
      color: getAppColors().accent,
    },
    readOnlyDayNumber: {
      color: getAppColors().mutedText,
    },
    sundayNumber: {
      color: getCalendarDayUi().sundayTextColor,
      opacity: getCalendarDayUi().weekendTextOpacity,
    },
    saturdayNumber: {
      color: getCalendarDayUi().saturdayTextColor,
      opacity: getCalendarDayUi().weekendTextOpacity,
    },
    amounts: {
      width: "100%",
      alignItems: "center",
      gap: 0,
      minHeight: CALENDAR_AMOUNT_SPACE_HEIGHT,
      paddingVertical: CALENDAR_AMOUNT_PADDING_VERTICAL,
    },
    emptyAmountLine: {
      color: getAppColors().transparent,
    },
    amountText: {
      maxWidth: "100%",
      fontSize: getCalendarDayUi().amountFontSize,
      lineHeight: getCalendarDayUi().amountLineHeight,
      includeFontPadding: false,
      textAlignVertical: "center",
      letterSpacing: -0.2,
      fontWeight: "600",
      textAlign: "center",
    },
    incomeText: {
      color: getAppColors().income,
    },
    readOnlyAmountText: {
      color: getAppColors().mutedText,
    },
  }),
);
