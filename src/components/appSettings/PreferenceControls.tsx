import type { ReactElement } from "react";
import { Switch } from "react-native";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { useAppTheme } from "../../hooks/useAppTheme";
import { SettingsGroup } from "./SettingsGroup";
import { SettingsRow } from "./SettingsRow";
import { SettingsValueRow } from "./SettingsValueRow";

export { SettingsGroup as PreferenceField };
export { SettingsPage as PreferenceList } from "./SettingsPage";

export type PreferenceFieldProps = {
  children: ReactElement;
  description?: string;
};

export type PreferenceToggleProps = {
  label: string;
  description?: string;
  value: boolean;
  onChange: (enabled: boolean) => void;
};

export type PreferenceValueProps = {
  label: string;
  description?: string;
  value: string;
  onPress?: () => void;
};

export function PreferenceToggle({ label, description, value, onChange }: PreferenceToggleProps) {
  useAppTheme();
  return (
    <SettingsGroup description={description}>
      <SettingsRow
        label={label}
        trailing={
          <Switch
            accessibilityLabel={label}
            onValueChange={onChange}
            value={value}
            {...getSwitchAppearance()}
          />
        }
      />
    </SettingsGroup>
  );
}

export function PreferenceValue({ label, description, value, onPress }: PreferenceValueProps) {
  return (
    <SettingsGroup description={description}>
      <SettingsValueRow
        label={label}
        value={value}
        onPress={onPress}
        indicator={onPress ? "right" : undefined}
      />
    </SettingsGroup>
  );
}
