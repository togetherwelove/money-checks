import {
  AnnualReportCopy as Copy,
  buildSelectedYearOptionLabel,
  type AnnualReportRangeMode,
} from "../../constants/annualReport";
import { SettingsGroup } from "../appSettings/SettingsGroup";
import { SettingsRow } from "../appSettings/SettingsRow";

export function AnnualReportPeriodOptions({
  selectedYear,
  disabled,
  onSelect,
}: {
  selectedYear: number;
  disabled?: boolean;
  onSelect: (mode: AnnualReportRangeMode) => Promise<boolean>;
}) {
  return (
    <SettingsGroup>
      <SettingsRow
        disabled={disabled}
        label={Copy.firstToLastOption}
        onPress={() => {
          void onSelect("first-to-last");
        }}
      />
      <SettingsRow
        disabled={disabled}
        label={buildSelectedYearOptionLabel(selectedYear)}
        onPress={() => {
          void onSelect("selected-year");
        }}
      />
      <SettingsRow
        disabled={disabled}
        label={Copy.customRangeOption}
        onPress={() => {
          void onSelect("custom-range");
        }}
      />
    </SettingsGroup>
  );
}
