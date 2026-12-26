import { createThemeValue } from "../lib/appTheme";
import { getAppColors } from "./colors";
import { AppMessages } from "./messages";
import type { AppColorScheme } from "./theme";
import { AppFontSize, CalendarAmountTypography } from "./typography";

export function isWeekendColumn(index: number) {
  return index === 0 || index === AppMessages.weekdayLabels.length - 1;
}

export const getCalendarDayUi = createThemeValue(
  (scheme: AppColorScheme) =>
    ({
      weekendTextColor:
        scheme === "dark" ? getAppColors(scheme).mutedStrongText : getAppColors(scheme).mutedText,
      readOnlyDayOpacity: 0.72,
      dayNumberFontSize: AppFontSize.label,
      weekdayFontSize: AppFontSize.caption,
      weekdayPaddingVertical: 8,
      amountFontSize: CalendarAmountTypography.fontSize,
      amountLineHeight: CalendarAmountTypography.lineHeight,
    }) as const,
);
