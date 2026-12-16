import { SettingsGroup } from "../appSettings/SettingsGroup";
import { SettingsRow } from "../appSettings/SettingsRow";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import DateTimePicker from "../AppDateTimePicker";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { NativePickerSheet } from "../NativePickerSheet";
import {
  AnnualReportCopy,
  AnnualReportUi,
  type AnnualReportRangeMode,
} from "../../constants/annualReport";
import { AnnualReportPeriodOptions } from "./AnnualReportPeriodOptions";
import { parseIsoDate, toIsoDate } from "../../utils/calendar";

type AnnualReportRangePickerModalProps = {
  disabled?: boolean;
  selectedYear: number | null;
  onSelectPeriod: (mode: AnnualReportRangeMode) => Promise<boolean>;
  endDate: string;
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (startDate: string, endDate: string) => Promise<boolean>;
  startDate: string;
};

type ActiveRangeField = "end" | "start";

export function AnnualReportRangePickerModal({
  disabled = false,
  selectedYear,
  onSelectPeriod,
  endDate,
  isOpen,
  onClose,
  onConfirm,
  startDate,
}: AnnualReportRangePickerModalProps) {
  const styles = getStyles();
  useAppTheme();
  const initialStartDate = useMemo(() => parseIsoDate(startDate), [startDate]);
  const initialEndDate = useMemo(() => parseIsoDate(endDate), [endDate]);
  const [draftStartDate, setDraftStartDate] = useState(initialStartDate);
  const [draftEndDate, setDraftEndDate] = useState(initialEndDate);
  const [activeField, setActiveField] = useState<ActiveRangeField>("start");

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    setDraftStartDate(initialStartDate);
    setDraftEndDate(initialEndDate);
    setActiveField("start");
  }, [initialEndDate, initialStartDate, isOpen]);

  const activeDate = activeField === "start" ? draftStartDate : draftEndDate;

  return (
    <NativePickerSheet
      isOpen={isOpen}
      onClose={onClose}
      title={
        selectedYear !== null ? AnnualReportCopy.optionTitle : AnnualReportCopy.customRangeTitle
      }
      action={
        selectedYear === null
          ? {
              label: AnnualReportCopy.exportAction,
              disabled,
              onPress: () => {
                void onConfirm(toIsoDate(draftStartDate), toIsoDate(draftEndDate));
              },
            }
          : undefined
      }
    >
      {selectedYear !== null ? (
        <AnnualReportPeriodOptions
          disabled={disabled}
          selectedYear={selectedYear}
          onSelect={onSelectPeriod}
        />
      ) : (
        <>
          <SettingsGroup>
            <SettingsRow
              disabled={disabled}
              accessibilityState={{ selected: activeField === "start" }}
              label={AnnualReportCopy.rangeStartLabel}
              onPress={() => setActiveField("start")}
              trailing={
                <Text numberOfLines={1} style={styles.dateFieldValue}>
                  {toIsoDate(draftStartDate)}
                </Text>
              }
            />
            <SettingsRow
              disabled={disabled}
              accessibilityState={{ selected: activeField === "end" }}
              label={AnnualReportCopy.rangeEndLabel}
              onPress={() => setActiveField("end")}
              trailing={
                <Text numberOfLines={1} style={styles.dateFieldValue}>
                  {toIsoDate(draftEndDate)}
                </Text>
              }
            />
          </SettingsGroup>
          <View style={styles.pickerSlot}>
            <DateTimePicker
              display="spinner"
              locale="ko-KR"
              mode="date"
              onChange={(_event, nextDate) => {
                if (!nextDate || disabled) {
                  return;
                }
                if (activeField === "start") {
                  setDraftStartDate(nextDate);
                  return;
                }
                setDraftEndDate(nextDate);
              }}
              value={activeDate}
            />
          </View>
        </>
      )}
    </NativePickerSheet>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    dateFieldValue: getSettingsGroupStyles().value,
    pickerSlot: {
      gap: AnnualReportUi.rangePickerGap,
    },
  }),
);
