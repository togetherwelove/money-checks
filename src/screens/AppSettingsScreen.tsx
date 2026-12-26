import { useState, type ReactNode } from "react";
import { Alert } from "react-native";
import { CalendarHeatmapSetting } from "../components/appSettings/CalendarHeatmapSetting";
import {
  PreferenceField,
  PreferenceList,
  PreferenceToggle,
} from "../components/appSettings/PreferenceControls";
import {
  SettingsValueSelector,
  SummaryBaseDaySetting,
} from "../components/appSettings/SettingsValueSelector";
import { AppSettingsCopy } from "../constants/appSettings";
import type { CalendarHeatmapMode } from "../constants/calendarHeatmap";
import { type CalendarSummaryMode, CalendarSummaryModes } from "../constants/calendarSummary";
import { ExpenseTextColorOptions } from "../constants/expenseTextColor";
import { ThemeModeOptions, ThemeSettings } from "../constants/theme";
import { useExpenseTextColor } from "../contexts/ExpenseTextColorContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { getThemeMode, setThemeMode } from "../lib/appTheme";
import { appStorage } from "../lib/appStorage";
import { prefersFrequentCategories, setFrequentCategories } from "../lib/categoryFrequency";

export type AppSettingsScreenProps = {
  userId: string;
  calendarSummaryBaseDay: number | null;
  calendarSummaryMode: CalendarSummaryMode;
  calendarHeatmapMode: CalendarHeatmapMode;
  onChangeCalendarSummaryBaseDay: (day: number) => void;
  onOpenCalendarHeatmap: () => void;
  screenTitle: ReactNode;
};

export function AppSettingsScreen({
  userId,
  calendarSummaryBaseDay,
  calendarSummaryMode,
  calendarHeatmapMode,
  onChangeCalendarSummaryBaseDay,
  onOpenCalendarHeatmap,
  screenTitle,
}: AppSettingsScreenProps) {
  useAppTheme();
  const expenseTextColor = useExpenseTextColor();
  const [frequentFirst, setFrequentFirst] = useState(() =>
    prefersFrequentCategories(appStorage, userId),
  );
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
        <CalendarHeatmapSetting mode={calendarHeatmapMode} onOpen={onOpenCalendarHeatmap} />
      </PreferenceField>
      <PreferenceToggle
        label={AppSettingsCopy.frequentCategoriesTitle}
        description={AppSettingsCopy.frequentCategoriesDescription}
        value={frequentFirst}
        onChange={(enabled) => {
          try {
            setFrequentCategories(appStorage, userId, enabled);
            setFrequentFirst(enabled);
          } catch {
            Alert.alert(AppSettingsCopy.preferenceSaveError);
          }
        }}
      />
    </PreferenceList>
  );
}
