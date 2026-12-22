import { createThemeValue } from "../lib/appTheme";
import { getAppColors } from "./colors";
import type { AppColorScheme } from "./theme";
import { AppFontSize, CalendarAmountTypography } from "./typography";

export const getCalendarDayUi = createThemeValue(
  (scheme: AppColorScheme) =>
    ({
      saturdayTextColor: getAppColors(scheme).mutedStrongText,
      sundayTextColor: getAppColors(scheme).mutedStrongText,
      weekendTextOpacity: 0.72,
      readOnlyDayOpacity: 0.72,
      dayNumberFontSize: AppFontSize.label,
      weekdayFontSize: AppFontSize.caption,
      weekdayPaddingVertical: 8,
      amountFontSize: CalendarAmountTypography.fontSize,
      amountLineHeight: CalendarAmountTypography.lineHeight,
      amountMinimumScale: 0.55,
    }) as const,
);
