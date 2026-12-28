import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { getAppColors } from "../constants/colors";

import { AnnualReportUi } from "../constants/annualReport";
import { AppFontSize } from "../constants/typography";

export function BlockingOverlay({ message }: { message?: string } = {}) {
  const styles = getStyles();
  useAppTheme();
  return (
    <View pointerEvents="auto" style={styles.overlay}>
      <View style={message ? styles.progress : undefined}>
        <ActivityIndicator color={getAppColors().primary} size="large" />
        {message ? <Text style={styles.message}>{message}</Text> : null}
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    progress: {
      alignItems: "center",
      gap: AnnualReportUi.progressGap,
      padding: AnnualReportUi.progressPadding,
      borderRadius: AnnualReportUi.progressRadius,
      backgroundColor: getAppColors().surface,
    },
    message: { fontSize: AppFontSize.body, color: getAppColors().text },
    overlay: {
      ...StyleSheet.absoluteFill,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: getAppColors().overlay,
    },
  }),
);
