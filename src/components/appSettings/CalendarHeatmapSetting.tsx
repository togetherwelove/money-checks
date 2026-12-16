import { StyleSheet, Switch, Text, View } from "react-native";
import { AppSettingsUi, AppSettingsCopy as Copy } from "../../constants/appSettings";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { getSwitchAppearance } from "../../constants/switchAppearance";
import { CompactTextProps } from "../../constants/textLayout";
import { getBrandPlusTextStyle } from "../../constants/uiStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { Feather } from "../AppIcons";
import { SettingsRow } from "./SettingsRow";

export function CalendarHeatmapSetting({
  isPlusActive,
  isEnabled,
  onToggle,
  onOpenSubscription,
}: {
  isPlusActive: boolean;
  isEnabled: boolean;
  onToggle: (enabled: boolean) => void;
  onOpenSubscription: () => void;
}) {
  useAppTheme();
  return (
    <SettingsRow
      label={Copy.heatmapTitle}
      labelProps={CompactTextProps}
      accessibilityLabel={!isPlusActive ? Copy.heatmapSubscriptionAction : undefined}
      onPress={!isPlusActive ? onOpenSubscription : undefined}
      labelAccessory={
        <View style={styles.badge}>
          {!isPlusActive ? (
            <Feather
              name="lock"
              color={getAppColors().accent}
              size={AppSettingsUi.plusLockIconSize}
            />
          ) : null}
          <Text {...CompactTextProps} style={getBrandPlusTextStyle()}>
            {Copy.plusBadge}
          </Text>
        </View>
      }
      trailing={
        <View pointerEvents={isPlusActive ? "auto" : "none"}>
          <Switch
            accessibilityLabel={Copy.heatmapTitle}
            disabled={!isPlusActive}
            onValueChange={onToggle}
            {...getSwitchAppearance()}
            value={isPlusActive && isEnabled}
          />
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: "row", alignItems: "center", gap: AppLayout.compactGap },
});
