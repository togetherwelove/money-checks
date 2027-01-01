import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { View } from "react-native";
import { AllMenuIcons } from "../../constants/allMenu";
import { getAppColors } from "../../constants/colors";
import { NotificationBadgeCopy } from "../../constants/notificationBadges";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import type { ComponentProps } from "react";
import { Feather } from "../AppIcons";
import { SettingsRow, type SettingsRowProps } from "./SettingsRow";

type SettingsActionRowProps = Omit<SettingsRowProps, "leading" | "trailing"> & {
  leadingIcon?: ComponentProps<typeof Feather>["name"] | typeof AllMenuIcons.excelExport;
  trailingIcon?: "chevron-right" | "chevron-up" | "chevron-down" | "external-link" | null;
  hasBadge?: boolean;
  onPress: () => void;
};

export function SettingsActionRow({
  leadingIcon,
  trailingIcon = "chevron-right",
  hasBadge,
  accessibilityLabel,
  ...row
}: SettingsActionRowProps) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  const colors = getAppColors();
  const size = SettingsGroupDesign.iconSize;
  const label = accessibilityLabel ?? row.label;

  return (
    <SettingsRow
      {...row}
      accessibilityLabel={
        hasBadge ? `${label}, ${NotificationBadgeCopy.unreadBookAccessibilityLabel}` : label
      }
      leading={
        leadingIcon ? (
          <View style={styles.iconSlot}>
            {leadingIcon === AllMenuIcons.excelExport ? (
              <MaterialCommunityIcons
                name={AllMenuIcons.excelExport}
                size={size}
                color={colors.excelExport}
              />
            ) : (
              <Feather name={leadingIcon} size={size} color={colors.text} />
            )}
          </View>
        ) : null
      }
      trailing={
        <>
          {hasBadge ? <View accessible={false} style={styles.notificationDot} /> : null}
          {trailingIcon ? (
            <Feather
              name={trailingIcon}
              size={trailingIcon === "chevron-right" ? SettingsGroupDesign.chevronSize : size}
              color={colors.mutedStrongText}
            />
          ) : null}
        </>
      }
    />
  );
}
