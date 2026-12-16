import { StyleSheet, Text, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";

type EmailRowProps = {
  label: string;
  email: string;
  badge?: string;
};

export function SettingsEmailRow({ label, email, badge }: EmailRowProps) {
  useAppTheme();
  const group = getSettingsGroupStyles();
  const styles = getStyles();
  return (
    <View style={group.row}>
      <Text style={group.label}>{label}</Text>
      <View style={styles.emailRow}>
        <Text
          selectable
          numberOfLines={1}
          ellipsizeMode="middle"
          accessibilityLabel={email}
          style={styles.email}
        >
          {email}
        </Text>
        {badge ? (
          <View style={styles.badge}>
            <Text style={styles.badgeLabel}>{badge}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    emailRow: {
      flex: 1,
      minWidth: 0,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "flex-end",
      gap: SettingsGroupDesign.textGap,
    },
    email: {
      ...getSettingsGroupStyles().value,
      fontSize: SettingsGroupDesign.compactValueFontSize,
      minWidth: 0,
      flexShrink: 1,
    },
    badge: {
      backgroundColor: getAppColors().surfaceStrong,
      borderColor: getAppColors().border,
      borderRadius: SettingsGroupDesign.titleGap,
      borderWidth: SettingsGroupDesign.borderWidth,
      paddingHorizontal: SettingsGroupDesign.titleGap,
      paddingVertical: SettingsGroupDesign.textGap,
      flexShrink: 1,
    },
    badgeLabel: {
      color: getAppColors().primary,
      fontSize: AppFontSize.caption,
      fontWeight: "800",
      lineHeight: AppLineHeight.caption,
    },
  }),
);
