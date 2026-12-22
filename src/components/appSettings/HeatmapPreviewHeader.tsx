import { Pressable, StyleSheet, Text, View } from "react-native";
import { AppSettingsCopy as Copy } from "../../constants/appSettings";
import { getAppColors } from "../../constants/colors";
import { HeaderActionUi } from "../../constants/headerActions";
import {
  getSettingsGroupStyles,
  SettingsGroupDesign as Design,
} from "../../constants/settingsGroupStyles";
import { OneLineTextFitProps } from "../../constants/textLayout";
import { type AppColorScheme, ColorSchemeOptions } from "../../constants/theme";
import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { createThemeValue } from "../../lib/appTheme";

type Props = {
  scheme: AppColorScheme;
  onChange: (value: AppColorScheme) => void;
};

export function HeatmapPreviewHeader({ scheme, onChange }: Props) {
  const group = getSettingsGroupStyles();
  const styles = getStyles();
  return (
    <View style={group.headingRow}>
      <Text
        {...OneLineTextFitProps}
        accessibilityRole="header"
        accessibilityLabel={`${Copy.heatmapExampleAmount} ${Copy.heatmapPreview}`}
        style={group.heading}
      >
        {Copy.heatmapPreview}
      </Text>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {ColorSchemeOptions.map(({ label, value }) => {
          const selected = value === scheme;
          return (
            <Pressable
              key={value}
              accessibilityRole="tab"
              accessibilityLabel={`${label} ${Copy.heatmapPreview}`}
              aria-selected={selected}
              onPress={() => onChange(value)}
              style={styles.button}
            >
              <View style={[styles.pill, selected && styles.activePill]}>
                <Text
                  {...OneLineTextFitProps}
                  style={[styles.label, selected && styles.activeLabel]}
                >
                  {label}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() => {
  const colors = getAppColors();
  return StyleSheet.create({
    tabs: { flexDirection: "row", gap: Design.textGap },
    button: { minHeight: HeaderActionUi.buttonSize, justifyContent: "center" },
    pill: {
      minWidth: Design.singleLineHeight,
      paddingHorizontal: Design.titleGap,
      paddingVertical: Design.textGap,
      alignItems: "center",
      borderRadius: Design.radius,
      backgroundColor: colors.surfaceStrong,
    },
    activePill: { backgroundColor: colors.primary },
    label: { color: colors.text, fontSize: AppFontSize.body, lineHeight: AppLineHeight.body },
    activeLabel: { color: colors.onPrimary, fontWeight: "700" },
  });
});
