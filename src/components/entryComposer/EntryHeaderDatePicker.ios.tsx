import { DatePicker, Host } from "@expo/ui/swift-ui";
import {
  accessibilityLabel,
  datePickerStyle,
  disabled as disabledModifier,
  font,
  labelsHidden,
} from "@expo/ui/swift-ui/modifiers";
import { useMemo } from "react";
import { Keyboard, View } from "react-native";
import { EntryComposerUi } from "../../constants/entryComposer";
import { EntryRegistrationCopy } from "../../constants/entryRegistration";
import { useAppTheme } from "../../hooks/useAppTheme";
import { parseIsoDate, toIsoDate } from "../../utils/calendar";
import type { EntryHeaderDatePickerProps } from "./EntryHeaderDatePicker";

export function EntryHeaderDatePicker({
  selectedDate,
  onSelectDate,
  disabled = false,
}: EntryHeaderDatePickerProps) {
  const colorScheme = useAppTheme();
  const selection = useMemo(() => parseIsoDate(selectedDate), [selectedDate]);

  return (
    <View
      onTouchStart={() => {
        if (!disabled) Keyboard.dismiss();
      }}
    >
      <Host {...sheetHost} alignment="center" colorScheme={colorScheme}>
        <DatePicker
          title={EntryRegistrationCopy.datePickerAccessibilityLabel}
          selection={selection}
          onDateChange={(date) => {
            if (!disabled) onSelectDate(toIsoDate(date));
          }}
          modifiers={[
            datePickerStyle("compact"),
            labelsHidden(),
            font({ size: EntryComposerUi.sheetFieldFontSize }),
            disabledModifier(disabled),
            accessibilityLabel(EntryRegistrationCopy.datePickerAccessibilityLabel),
          ]}
        />
      </Host>
    </View>
  );
}

const sheetHost = {
  matchContents: { horizontal: true },
  style: { height: EntryComposerUi.sheetControlSize, maxWidth: "100%" },
} as const;
