import { useEffect, useRef } from "react";
import { Pressable, Text } from "react-native";
import { getAppColors } from "../../constants/colors";
import { EntryComposerUi } from "../../constants/entryComposer";
import { EntryRegistrationCopy } from "../../constants/entryRegistration";
import { formatSelectedDateWithYear } from "../../utils/calendar";
import type { EntryHeaderDatePickerProps } from "./EntryHeaderDatePicker";

export function EntryHeaderDatePicker({
  selectedDate,
  onSelectDate,
  disabled = false,
}: EntryHeaderDatePickerProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (disabled) dialog.current?.close();
  }, [disabled]);

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={EntryRegistrationCopy.datePickerAccessibilityLabel}
        disabled={disabled}
        onPress={() => {
          if (input.current) input.current.value = selectedDate;
          dialog.current?.showModal();
        }}
      >
        <Text
          style={{
            color: getAppColors().text,
            fontSize: EntryComposerUi.sheetFieldFontSize,
            fontWeight: "600",
          }}
        >
          {formatSelectedDateWithYear(selectedDate)}
        </Text>
      </Pressable>
      <dialog ref={dialog} aria-label={EntryRegistrationCopy.datePickerAccessibilityLabel}>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (disabled || !input.current?.value) return;
            onSelectDate(input.current.value);
            dialog.current?.close();
          }}
        >
          <input ref={input} aria-label="날짜 선택" type="date" required />
          <button type="button" onClick={() => dialog.current?.close()}>
            닫기
          </button>
          <button type="submit">확인</button>
        </form>
      </dialog>
    </>
  );
}
