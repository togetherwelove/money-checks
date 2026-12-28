import type { ReactNode, Ref } from "react";
import {
  Pressable,
  StyleSheet,
  type StyleProp,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import { getAppColors } from "../constants/colors";
import { floatingControlSurface } from "../constants/headerActions";
import { FooterTabBarUi as Ui } from "../constants/menu";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { ActionCapsule, supportsInteractiveGlass } from "./ActionCapsule";

const radius = Ui.buttonSize / 2;

type FooterButtonProps = {
  children: ReactNode;
  ref?: Ref<ViewInstance>;
  collapsable?: boolean;
  accessibilityLabel: string;
  accessibilityHint?: string;
  disabled: boolean;
  selected?: boolean;
  primary?: boolean;
  standalone?: boolean;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
};

export function FooterButton({
  disabled,
  selected,
  primary = false,
  standalone = primary,
  style,
  onPress,
  ...props
}: FooterButtonProps) {
  useAppTheme();
  const styles = getStyles();
  const buttonStyle = [styles.button, style, disabled && styles.disabled];
  const button = (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityState={{ disabled, selected }}
      disabled={disabled}
      onPress={() => {
        if (!disabled) onPress();
      }}
      style={
        supportsInteractiveGlass
          ? buttonStyle
          : ({ pressed }) => [
              ...buttonStyle,
              standalone && (primary ? styles.primary : styles.surface),
              pressed && styles.pressed,
            ]
      }
    />
  );
  if (!standalone || !supportsInteractiveGlass) return button;
  return (
    <ActionCapsule disabled={disabled} primary={primary}>
      {button}
    </ActionCapsule>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    button: {
      height: Ui.buttonSize,
      minWidth: Ui.buttonSize,
      alignItems: "center",
      justifyContent: "center",
    },
    surface: { borderRadius: radius, ...floatingControlSurface(getAppColors()) },
    primary: { borderRadius: radius, backgroundColor: getAppColors().primary },
    pressed: { opacity: Ui.pressedOpacity },
    disabled: { opacity: Ui.disabledOpacity },
  }),
);
