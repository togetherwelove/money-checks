import { Picker, Text } from "@expo/ui/swift-ui";
import { pickerStyle, tag, tint } from "@expo/ui/swift-ui/modifiers";
import { AppSettingsCopy } from "../../constants/appSettings";
import {
  CalendarSummaryBaseDay,
  CalendarSummaryBaseDayOptions,
} from "../../constants/calendarSummary";
import { getAppColors } from "../../constants/colors";
import { getNativeSettingsGroupStyles } from "../../constants/nativeSettingsGroupStyles.ios";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { NativeSettingsGroup } from "./NativeSettingsGroup.ios";
import type {
  SettingsValueSelectorProps,
  SummaryBaseDaySettingProps,
} from "./SettingsValueSelector";

const getMenuPicker = createThemeValue(() => [
  ...getNativeSettingsGroupStyles().row,
  pickerStyle("menu"),
  tint(getAppColors().mutedText),
]);

const baseDayOptions = [
  { value: CalendarSummaryBaseDay.unselected, label: AppSettingsCopy.summaryBaseDayPlaceholder },
  ...CalendarSummaryBaseDayOptions,
];

export function SettingsValueSelector<Value extends string | number>({
  label,
  description,
  value,
  options,
  onChange,
}: SettingsValueSelectorProps<Value>) {
  useAppTheme();
  return (
    <NativeSettingsGroup description={description}>
      <Picker
        label={label}
        selection={value}
        onSelectionChange={onChange}
        modifiers={getMenuPicker()}
      >
        {options.map((option) => (
          <Text key={option.value} modifiers={[tag(option.value)]}>
            {option.label}
          </Text>
        ))}
      </Picker>
    </NativeSettingsGroup>
  );
}

export function SummaryBaseDaySetting({ value, onChange }: SummaryBaseDaySettingProps) {
  return (
    <SettingsValueSelector
      label={AppSettingsCopy.summaryBaseDayTitle}
      options={baseDayOptions}
      value={value ?? CalendarSummaryBaseDay.unselected}
      onChange={(day) => {
        if (day >= CalendarSummaryBaseDay.min && day <= CalendarSummaryBaseDay.max) onChange(day);
      }}
    />
  );
}
