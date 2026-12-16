import { type ComponentRef, useMemo, useRef, useState } from "react";
import { View } from "react-native";
import { AppSettingsCopy } from "../../constants/appSettings";
import { CalendarSummaryBaseDayOptions } from "../../constants/calendarSummary";
import { type MenuAction, MenuView, type NativeActionEvent } from "../AppMenu";
import { CalendarSummaryBaseDayPickerModal } from "./CalendarSummaryBaseDayPickerModal";
import { SettingsGroup } from "./SettingsGroup";
import { SettingsValueRow } from "./SettingsValueRow";

export type SettingsValueSelectorProps<Value extends string | number> = {
  label: string;
  description?: string;
  value: Value;
  options: readonly { label: string; value: Value }[];
  onChange: (value: Value) => void;
};

export type SummaryBaseDaySettingProps = {
  value: number | null;
  onChange: (day: number) => void;
};

const activateMenu = "activate";
const menuAccessibilityActions = [{ name: activateMenu }];

export function SettingsValueSelector<Value extends string | number>({
  label,
  description,
  value,
  options,
  onChange,
}: SettingsValueSelectorProps<Value>) {
  const menu = useRef<ComponentRef<typeof MenuView>>(null);
  const selected = options.find((option) => option.value === value) ?? options[0];
  const actions = useMemo<MenuAction[]>(
    () =>
      options.map((option) => ({
        id: String(option.value),
        state: option.value === value ? "on" : "off",
        title: option.label,
      })),
    [options, value],
  );
  const select = ({ nativeEvent }: NativeActionEvent) => {
    const option = options.find((item) => String(item.value) === nativeEvent.event);
    if (option) onChange(option.value);
  };
  return (
    <SettingsGroup description={description}>
      <MenuView ref={menu} actions={actions} onPressAction={select} isAnchoredToRight>
        <View
          accessible
          accessibilityRole="button"
          accessibilityLabel={label}
          accessibilityValue={{ text: selected.label }}
          accessibilityActions={menuAccessibilityActions}
          onAccessibilityAction={({ nativeEvent }) => {
            if (nativeEvent.actionName === activateMenu) menu.current?.show();
          }}
        >
          <SettingsValueRow label={label} value={selected.label} indicator="down" />
        </View>
      </MenuView>
    </SettingsGroup>
  );
}

export function SummaryBaseDaySetting({ value, onChange }: SummaryBaseDaySettingProps) {
  const [isOpen, setOpen] = useState(false);
  const selected = CalendarSummaryBaseDayOptions.find((option) => option.value === value);
  const day = selected?.label ?? AppSettingsCopy.summaryBaseDayPlaceholder;
  return (
    <>
      <SettingsGroup>
        <SettingsValueRow
          label={AppSettingsCopy.summaryBaseDayTitle}
          onPress={() => setOpen(true)}
          value={day}
          indicator="down"
        />
      </SettingsGroup>
      <CalendarSummaryBaseDayPickerModal
        baseDay={value}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
        onSelect={(day) => {
          onChange(day);
          setOpen(false);
        }}
      />
    </>
  );
}
