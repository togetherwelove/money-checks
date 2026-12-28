import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { StyleSheet, View } from "react-native";
import { getAppColors } from "../constants/colors";
import { floatingControlSurface, HeaderActionUi as Ui } from "../constants/headerActions";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";

const supportsGlass = isLiquidGlassAvailable();

export function HeaderGlass() {
  const theme = useAppTheme();
  const styles = getStyles();
  return supportsGlass ? (
    <GlassView
      pointerEvents="none"
      colorScheme={theme}
      glassEffectStyle="regular"
      style={styles.shape}
    />
  ) : (
    <View pointerEvents="none" style={[styles.shape, styles.surface]} />
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    shape: { ...StyleSheet.absoluteFill, borderRadius: Ui.buttonSize / 2 },
    surface: floatingControlSurface(getAppColors()),
  }),
);
