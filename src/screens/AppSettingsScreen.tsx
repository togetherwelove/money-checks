import type { ReactNode } from "react";
import { CalendarHeatmapSetting } from "../components/appSettings/CalendarHeatmapSetting";
import { PreferenceField, PreferenceList } from "../components/appSettings/PreferenceControls";
import {
  SettingsValueSelector,
  SummaryBaseDaySetting,
} from "../components/appSettings/SettingsValueSelector";
import { AppSettingsCopy } from "../constants/appSettings";
import { type CalendarSummaryMode, CalendarSummaryModes } from "../constants/calendarSummary";
import { ExpenseTextColorOptions } from "../constants/expenseTextColor";
import { ThemeModeOptions, ThemeSettings } from "../constants/theme";
import { useExpenseTextColor } from "../contexts/ExpenseTextColorContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { getThemeMode, setThemeMode } from "../lib/appTheme";

export type AppSettingsScreenProps = {
  calendarSummaryBaseDay: number | null;
  calendarSummaryMode: CalendarSummaryMode;
  isCalendarHeatmapEnabled: boolean;
  isPlusActive: boolean;
  onChangeCalendarSummaryBaseDay: (day: number) => void;
  onOpenSubscription: () => void;
  onToggleCalendarHeatmap: (enabled: boolean) => void;
  screenTitle: ReactNode;
};

export function AppSettingsScreen({
  calendarSummaryBaseDay,
  calendarSummaryMode,
  isCalendarHeatmapEnabled,
  isPlusActive,
  onChangeCalendarSummaryBaseDay,
  onOpenSubscription,
  onToggleCalendarHeatmap,
  screenTitle,
}: AppSettingsScreenProps) {
  useAppTheme();
  const expenseTextColor = useExpenseTextColor();
  return (
    <PreferenceList screenTitle={screenTitle}>
      <SettingsValueSelector
        label={ThemeSettings.title}
        value={getThemeMode()}
        options={ThemeModeOptions}
        onChange={setThemeMode}
      />
      {calendarSummaryMode === CalendarSummaryModes.selectedMonth ? (
        <SummaryBaseDaySetting
          value={calendarSummaryBaseDay}
          onChange={onChangeCalendarSummaryBaseDay}
        />
      ) : null}
      <SettingsValueSelector
        label={AppSettingsCopy.expenseTextColorTitle}
        description={AppSettingsCopy.expenseTextColorDescription}
        value={expenseTextColor.mode}
        options={ExpenseTextColorOptions}
        onChange={expenseTextColor.updateMode}
      />
      <PreferenceField description={AppSettingsCopy.heatmapDescription}>
        <CalendarHeatmapSetting
          isPlusActive={isPlusActive}
          isEnabled={isCalendarHeatmapEnabled}
          onToggle={onToggleCalendarHeatmap}
          onOpenSubscription={onOpenSubscription}
        />
      </PreferenceField>
    </PreferenceList>
  );
}
