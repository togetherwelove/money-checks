import type { ReactNode, Ref } from "react";
import {
  Pressable,
  Text,
  View,
  type PressableProps,
  type StyleProp,
  type TextProps,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";

export type SettingsRowProps = Pick<
  PressableProps,
  | "accessibilityLabel"
  | "accessibilityRole"
  | "accessibilityState"
  | "accessibilityValue"
  | "accessibilityHint"
  | "onLongPress"
  | "delayLongPress"
> & {
  ref?: Ref<ViewInstance>;
  label: string;
  labelProps?: TextProps;
  rowStyle?: StyleProp<ViewStyle>;
  description?: string;
  leading?: ReactNode;
  labelAccessory?: ReactNode;
  trailing?: ReactNode;
  onPress?: () => void;
  disabled?: boolean;
  destructive?: boolean;
};

export function SettingsRow({
  ref,
  label,
  labelProps,
  rowStyle,
  description,
  leading,
  labelAccessory,
  trailing,
  onPress,
  disabled = false,
  destructive,
  accessibilityRole = "button",
  accessibilityState,
  ...accessibility
}: SettingsRowProps) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  const selected = accessibilityState?.selected;
  const title = (
    <Text
      {...AppTextBreakProps}
      {...labelProps}
      style={[
        styles.label,
        Boolean(labelAccessory) && styles.accessoryLabel,
        labelProps?.style,
        selected && styles.selectedLabel,
        destructive && styles.destructive,
      ]}
    >
      {label}
    </Text>
  );
  const content = (
    <>
      {leading}
      <View style={styles.content}>
        {labelAccessory ? (
          <View style={styles.labelRow}>
            {title}
            {labelAccessory}
          </View>
        ) : (
          title
        )}
        {description ? (
          <Text {...AppTextBreakProps} style={styles.description}>
            {description}
          </Text>
        ) : null}
      </View>
      {typeof trailing === "string" ? <Text style={styles.value}>{trailing}</Text> : trailing}
    </>
  );

  if (!onPress)
    return (
      <View ref={ref} style={[styles.row, rowStyle]}>
        {content}
      </View>
    );

  return (
    <Pressable
      {...accessibility}
      ref={ref}
      collapsable={ref ? false : undefined}
      accessibilityRole={accessibilityRole}
      accessibilityState={{ ...accessibilityState, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        rowStyle,
        (selected || (pressed && !disabled)) && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {content}
    </Pressable>
  );
}
