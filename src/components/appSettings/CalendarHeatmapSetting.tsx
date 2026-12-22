import { AppSettingsCopy } from "../../constants/appSettings";
import { CalendarHeatmapCopy, type CalendarHeatmapMode } from "../../constants/calendarHeatmap";
import { CompactTextProps } from "../../constants/textLayout";
import { SettingsValueRow } from "./SettingsValueRow";

type Props = { mode: CalendarHeatmapMode; onOpen: () => void };

export function CalendarHeatmapSetting({ mode, onOpen }: Props) {
  const value = CalendarHeatmapCopy[mode].label;
  return (
    <SettingsValueRow
      label={AppSettingsCopy.heatmapTitle}
      labelProps={CompactTextProps}
      value={value}
      indicator="right"
      accessibilityLabel={AppSettingsCopy.heatmapTitle}
      accessibilityValue={{ text: value }}
      onPress={onOpen}
    />
  );
}
