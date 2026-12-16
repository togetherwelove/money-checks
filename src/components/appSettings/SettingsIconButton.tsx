import type { ComponentProps } from "react";
import { Text, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { ActionButton } from "../ActionButton";
import { Feather } from "../AppIcons";

type Props = Pick<
  ComponentProps<typeof ActionButton>,
  "label" | "disabled" | "loading" | "onPress"
> & {
  icon: ComponentProps<typeof Feather>["name"];
};

export function SettingsIconButton({ icon, label, ...action }: Props) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <ActionButton
      {...action}
      shape="capsule"
      variant="secondary"
      label={label}
      labelContent={
        <View style={styles.buttonContent}>
          <View style={styles.iconSlot}>
            <Feather name={icon} size={SettingsGroupDesign.iconSize} color={getAppColors().text} />
          </View>
          <Text style={[styles.label, styles.accessoryLabel]}>{label}</Text>
        </View>
      }
    />
  );
}
