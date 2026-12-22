import { Text, View } from "react-native";
import { AppSettingsUi } from "../../constants/appSettings";
import { getAppColors } from "../../constants/colors";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { Feather } from "../AppIcons";
import { SettingsRow, type SettingsRowProps } from "./SettingsRow";

type Props = Pick<
  SettingsRowProps,
  | "label"
  | "labelAccessory"
  | "labelProps"
  | "onPress"
  | "accessibilityLabel"
  | "accessibilityValue"
> & {
  value: string;
  indicator?: "right" | "down";
};

export function SettingsValueRow({ value, indicator, ...row }: Props) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <SettingsRow
      {...row}
      rowStyle={styles.valueRow}
      trailing={
        <View style={styles.valueAction}>
          {value ? (
            <Text {...AppTextBreakProps} style={styles.value}>
              {value}
            </Text>
          ) : null}
          {indicator ? (
            <Feather
              color={getAppColors().mutedStrongText}
              name={indicator === "right" ? "chevron-right" : "chevron-down"}
              size={
                indicator === "right"
                  ? SettingsGroupDesign.chevronSize
                  : AppSettingsUi.selectionChevronIconSize
              }
            />
          ) : null}
        </View>
      }
    />
  );
}
