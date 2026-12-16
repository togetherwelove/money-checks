import { Text, View } from "react-native";
import { AppSettingsUi } from "../../constants/appSettings";
import { getAppColors } from "../../constants/colors";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { Feather } from "../AppIcons";
import { SettingsRow } from "./SettingsRow";

type Props = {
  label: string;
  value: string;
  indicator?: "right" | "down";
  onPress?: () => void;
};

export function SettingsValueRow({ label, value, indicator, onPress }: Props) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <SettingsRow
      label={label}
      onPress={onPress}
      rowStyle={styles.valueRow}
      trailing={
        <View style={styles.valueAction}>
          <Text {...AppTextBreakProps} style={styles.value}>
            {value}
          </Text>
          {indicator ? (
            <Feather
              color={getAppColors().mutedStrongText}
              name={indicator === "right" ? "chevron-right" : "chevron-down"}
              size={
                indicator === "right"
                  ? SettingsGroupDesign.iconSize
                  : AppSettingsUi.selectionChevronIconSize
              }
            />
          ) : null}
        </View>
      }
    />
  );
}
