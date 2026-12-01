import type { ComponentProps } from "react";
import type NativeDateTimePicker from "@react-native-community/datetimepicker";
import { toIsoDate } from "../utils/calendar";

type PickerProps = Pick<
  ComponentProps<typeof NativeDateTimePicker>,
  "value" | "minimumDate" | "maximumDate" | "onChange"
>;

export default function AppDateTimePicker({
  value,
  minimumDate,
  maximumDate,
  onChange,
}: PickerProps) {
  return (
    <input
      aria-label="날짜 선택"
      type="date"
      value={toIsoDate(value)}
      min={minimumDate && toIsoDate(minimumDate)}
      max={maximumDate && toIsoDate(maximumDate)}
      onInput={(event) => {
        const input = event.currentTarget;
        if (!input.value || !input.validity.valid) return;
        const [year, month, day] = input.value.split("-").map(Number);
        const date = new Date(0);
        date.setFullYear(year, month - 1, day);
        date.setHours(0, 0, 0, 0);
        onChange?.(
          {
            type: "set",
            nativeEvent: { timestamp: date.getTime(), utcOffset: -date.getTimezoneOffset() },
          },
          date,
        );
      }}
    />
  );
}
