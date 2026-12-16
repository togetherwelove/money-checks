import { AppFontSize } from "../../constants/typography";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { MenuView, type MenuAction } from "../AppMenu";
import { useMemo } from "react";
import { Keyboard, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { AppSettingsUi } from "../../constants/appSettings";
import { getAppColors } from "../../constants/colors";
import { CurrencyUnitLabels } from "../../constants/currency";
import { AppTextBreakProps } from "../../constants/textLayout";
import { Feather } from "../AppIcons";

import { resolveDisplayCurrency } from "../../lib/currencyPreference";
import {
  NotificationDefaultThresholdPeriods,
  NotificationThresholdAmountCopy,
  NotificationUiCopy,
} from "../../notifications/config/notificationCopy";
import { NotificationThresholdAmountInput } from "../../notifications/config/notificationThresholdLimits";
import type { NotificationThresholdPeriod } from "../../notifications/domain/notificationEvents";
import type { NotificationThresholdSettings } from "../../notifications/preferences/notificationPreferences";
import { formatAmountInput } from "../../utils/amount";

type NotificationThresholdFieldProps = {
  onChangePeriod: (period: NotificationThresholdPeriod) => void;
  onChangeValue: (value: string) => void;
  onToggleEnabled: (enabled: boolean) => void;
  settings: NotificationThresholdSettings;
};

export function NotificationThresholdField({
  onChangePeriod,
  onChangeValue,
  onToggleEnabled,
  settings,
}: NotificationThresholdFieldProps) {
  const styles = getStyles();
  useAppTheme();
  const currencyUnitLabel = CurrencyUnitLabels[resolveDisplayCurrency()];
  const periodActions = useMemo<MenuAction[]>(
    () =>
      settings.periodOptions.map((option) => ({
        id: option.key,
        title: option.label,
        state: option.key === settings.selectedKey ? "on" : "off",
      })),
    [settings.periodOptions, settings.selectedKey],
  );
  const selectedPeriodOption =
    settings.periodOptions.find((option) => option.key === settings.selectedKey) ??
    settings.periodOptions[0];
  const formattedAmountValue = formatAmountInput(settings.amountValue);
  const amountInputWidth = resolveAmountInputWidth(formattedAmountValue);

  return (
    <View style={styles.amountField}>
      <View style={styles.amountControl}>
        <MenuView
          actions={periodActions}
          title={NotificationUiCopy.thresholdPeriodPickerTitle}
          onOpenMenu={() => Keyboard.dismiss()}
          onPressAction={({ nativeEvent }) => {
            const option = settings.periodOptions.find((item) => item.key === nativeEvent.event);
            if (option) onChangePeriod(NotificationDefaultThresholdPeriods[option.key]);
          }}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={NotificationUiCopy.thresholdPeriodPickerTitle}
            accessibilityValue={{ text: selectedPeriodOption?.label }}
            style={({ pressed }) => [
              styles.periodButton,
              pressed ? styles.periodButtonPressed : null,
            ]}
          >
            <Text style={styles.periodText}>{selectedPeriodOption?.label}</Text>
            <Feather
              color={getAppColors().mutedStrongText}
              name="chevron-down"
              size={AppSettingsUi.selectionChevronIconSize}
            />
          </Pressable>
        </MenuView>
        <View style={styles.amountRow}>
          <TextInput
            accessibilityLabel={NotificationUiCopy.thresholdAmountLabel}
            inputMode="numeric"
            keyboardType="numeric"
            maxLength={NotificationThresholdAmountInput.maxFormattedLength}
            onChangeText={onChangeValue}
            placeholder={NotificationThresholdAmountCopy.placeholder}
            returnKeyType="done"
            style={[styles.amountInput, { width: amountInputWidth }]}
            value={formattedAmountValue}
          />
          <Text {...AppTextBreakProps} style={styles.currency}>
            {currencyUnitLabel}
          </Text>
          <Text {...AppTextBreakProps} style={styles.amountSuffix}>
            {NotificationThresholdAmountCopy.exceededLabel}
          </Text>
        </View>
      </View>
      <Switch
        accessibilityLabel={NotificationUiCopy.thresholdToggleLabel}
        onValueChange={onToggleEnabled}
        {...getSwitchAppearance()}
        value={settings.enabled}
      />
    </View>
  );
}

function resolveAmountInputWidth(value: string): number {
  const displayLength = Math.max(value.length, NotificationThresholdAmountCopy.placeholder.length);
  const measuredWidth =
    displayLength * NotificationThresholdAmountInput.characterWidth +
    NotificationThresholdAmountInput.horizontalPadding * 2;

  return Math.min(
    NotificationThresholdAmountInput.inputWidth,
    Math.max(NotificationThresholdAmountInput.minInputWidth, measuredWidth),
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    amountInput: {
      backgroundColor: "transparent",
      borderBottomColor: getAppColors().border,
      borderBottomWidth: 1,
      borderCurve: "continuous",
      borderRadius: 0,
      color: getAppColors().text,
      fontSize: AppFontSize.body,
      fontWeight: "600",
      minHeight: SettingsGroupDesign.fieldMinHeight,
      paddingHorizontal: NotificationThresholdAmountInput.horizontalPadding,
      paddingVertical: SettingsGroupDesign.textGap,
    },
    amountControl: {
      alignItems: "center",
      flexDirection: "row",
      flexShrink: 1,
      flexWrap: "wrap",
      gap: SettingsGroupDesign.contentGap,
      minWidth: 0,
    },
    amountRow: {
      alignItems: "center",
      flexDirection: "row",
      flexWrap: "wrap",
      gap: SettingsGroupDesign.textGap,
    },
    amountSuffix: {
      color: getAppColors().text,
      fontSize: AppFontSize.body,
      fontWeight: "700",
    },
    currency: {
      color: getAppColors().mutedText,
      fontSize: AppFontSize.caption,
      fontWeight: "600",
      paddingEnd: SettingsGroupDesign.textGap,
    },
    amountField: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      gap: SettingsGroupDesign.contentGap,
    },
    periodButton: {
      alignItems: "center",
      alignSelf: "flex-start",
      flexDirection: "row",
      gap: 2,
      minHeight: SettingsGroupDesign.fieldMinHeight,
      paddingHorizontal: 0,
    },
    periodText: getSettingsGroupStyles().label,
    periodButtonPressed: {
      opacity: 0.72,
    },
  }),
);
