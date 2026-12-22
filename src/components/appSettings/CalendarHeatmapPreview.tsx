import { StyleSheet, View } from "react-native";
import { AppSettingsCopy as Copy } from "../../constants/appSettings";
import {
  CalendarHeatmapExample as Example,
  CalendarHeatmapCopy,
  type CalendarHeatmapMode,
  CalendarHeatmapModes,
} from "../../constants/calendarHeatmap";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import type { AppColorScheme } from "../../constants/theme";
import { createThemeValue } from "../../lib/appTheme";
import type { CalendarDay } from "../../types/ledger";
import { MonthCalendar } from "../MonthCalendar";
import { WeekdayHeader } from "../WeekdayHeader";
import { SettingsGroup } from "./SettingsGroup";

function previewDay(index: number, expense: number, income = 0): CalendarDay {
  const dayNumber = String(Example.firstDay + index);
  return {
    isoDate: `${Example.month}-${dayNumber.padStart(2, "0")}`,
    dayNumber,
    income,
    expense,
    balance: income - expense,
    isCurrentMonth: true,
    isToday: false,
  };
}

const defaultDays = Example.amounts.map(({ income, expense }, index) =>
  previewDay(index, expense, income),
);
const backgroundDays = Example.backgroundExpenses.map((expense, index) =>
  previewDay(index, expense),
);
const ignoreDate = () => {};

type Props = { mode: CalendarHeatmapMode; scheme: AppColorScheme };

export function CalendarHeatmapPreview({ mode, scheme }: Props) {
  const styles = getStyles(scheme);
  return (
    <SettingsGroup>
      <View
        accessible
        accessibilityLabel={`${Copy.heatmapPreview}, ${CalendarHeatmapCopy[mode].label}`}
        accessibilityLiveRegion="polite"
        pointerEvents="none"
        style={styles.preview}
      >
        <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.weekdays}>
            <WeekdayHeader scheme={scheme} />
          </View>
          <MonthCalendar
            days={mode === CalendarHeatmapModes.background ? backgroundDays : defaultDays}
            scheme={scheme}
            heatmapMode={mode}
            selectedDate={Example.selectedDate}
            onSelectDate={ignoreDate}
          />
        </View>
      </View>
    </SettingsGroup>
  );
}

const getStyles = createThemeValue((scheme: AppColorScheme) =>
  StyleSheet.create({
    preview: {
      backgroundColor: getAppColors(scheme).screenBackground,
      paddingTop: AppLayout.compactGap,
      paddingBottom: AppLayout.cardContentPadding,
    },
    weekdays: { paddingHorizontal: AppLayout.screenPadding },
  }),
);
