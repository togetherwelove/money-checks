import {
  Button,
  Host,
  HStack,
  List,
  RNHostView,
  Spacer,
  Text,
  Toggle,
  VStack,
} from "@expo/ui/swift-ui";
import { tint } from "@expo/ui/swift-ui/modifiers";
import type { ReactNode } from "react";
import { View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { getNativeSettingsGroupStyles } from "../../constants/nativeSettingsGroupStyles.ios";
import { getNativeSettingsStyles } from "../../constants/nativeSettingsStyles";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { NativeSettingsGroup } from "./NativeSettingsGroup.ios";
import type {
  PreferenceFieldProps,
  PreferenceToggleProps,
  PreferenceValueProps,
} from "./PreferenceControls";

export function PreferenceList({
  screenTitle,
  children,
}: {
  screenTitle?: ReactNode;
  children: ReactNode;
}) {
  const colorScheme = useAppTheme();
  return (
    <Host
      style={getSettingsGroupStyles().screen}
      useViewportSizeMeasurement
      colorScheme={colorScheme}
      seedColor={getAppColors().primary}
    >
      <List modifiers={getNativeSettingsStyles().list}>
        {screenTitle ? (
          <RNHostView matchContents>
            <View>{screenTitle}</View>
          </RNHostView>
        ) : null}
        {children}
      </List>
    </Host>
  );
}

export function PreferenceField({ description, children }: PreferenceFieldProps) {
  return (
    <NativeSettingsGroup description={description}>
      <RNHostView matchContents={{ vertical: true }}>{children}</RNHostView>
    </NativeSettingsGroup>
  );
}

const getToggleModifiers = createThemeValue(() => [
  ...getNativeSettingsGroupStyles().row,
  tint(getSwitchAppearance().trackColor.true),
]);

export function PreferenceToggle({ label, description, value, onChange }: PreferenceToggleProps) {
  useAppTheme();
  return (
    <NativeSettingsGroup description={description}>
      <Toggle isOn={value} modifiers={getToggleModifiers()} onIsOnChange={onChange}>
        <Text modifiers={getNativeSettingsGroupStyles().title}>{label}</Text>
      </Toggle>
    </NativeSettingsGroup>
  );
}

export function PreferenceValue({ label, description, value, onPress }: PreferenceValueProps) {
  useAppTheme();
  const styles = getNativeSettingsGroupStyles();
  const content = (
    <HStack spacing={SettingsGroupDesign.contentGap}>
      <Text modifiers={styles.title}>{label}</Text>
      <Spacer />
      <Text modifiers={styles.value}>{value}</Text>
    </HStack>
  );
  return (
    <NativeSettingsGroup description={description}>
      {onPress ? (
        <Button onPress={onPress} modifiers={styles.row}>
          {content}
        </Button>
      ) : (
        <VStack alignment="leading" modifiers={styles.row}>
          {content}
        </VStack>
      )}
    </NativeSettingsGroup>
  );
}
