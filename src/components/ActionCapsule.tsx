import { GlassView, isGlassEffectAPIAvailable, isLiquidGlassAvailable } from "expo-glass-effect";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { getAppColors } from "../constants/colors";
import { floatingControlSurface, HeaderActionUi } from "../constants/headerActions";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";

export const supportsInteractiveGlass = isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

type Props = {
  children: ReactNode;
  disabled?: boolean;
  primary?: boolean;
  inToolbar?: boolean;
};

export function ActionCapsule({
  children,
  disabled = false,
  primary = false,
  inToolbar = false,
}: Props) {
  const colorScheme = useAppTheme();
  const styles = getStyles();
  // One glass surface moves all the controls together. Each child handles its own taps.
  return supportsInteractiveGlass ? (
    <GlassView
      colorScheme={colorScheme}
      glassEffectStyle="regular"
      isInteractive={!disabled}
      tintColor={primary ? getAppColors().primary : undefined}
      style={[styles.capsule, primary && styles.shrink]}
    >
      {children}
    </GlassView>
  ) : (
    <View style={[styles.capsule, inToolbar ? styles.toolbarSurface : styles.surface]}>
      {children}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    capsule: {
      flexDirection: "row",
      alignItems: "center",
      borderRadius: HeaderActionUi.buttonSize / 2,
    },
    shrink: { flexShrink: 1 },
    // Native navigation items clip shadows to the item's rectangular bounds.
    toolbarSurface: { backgroundColor: getAppColors().floatingToolbarSurface },
    surface: floatingControlSurface(getAppColors()),
  }),
);
