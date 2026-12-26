import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { ScrollView, StyleSheet, Text } from "react-native";
import { AppNotices } from "./AppNotices";

import { StartupCopy } from "../constants/startup";
import { AppLayout } from "../constants/layout";
import {
  getCardTitleTextStyle,
  getPageSectionStyle,
  getSupportingTextStyle,
} from "../constants/uiStyles";
import { ActionButton } from "./ActionButton";

export function StartupErrorScreen({ message, onRetry }: { message: string; onRetry: () => void }) {
  const styles = getStyles();
  useAppTheme();
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <AppNotices />
      <Text accessibilityRole="header" style={getCardTitleTextStyle()}>
        {StartupCopy.title}
      </Text>
      <Text accessibilityRole="alert" style={getSupportingTextStyle()}>
        {message}
      </Text>
      <ActionButton label={StartupCopy.retry} onPress={onRetry} variant="primary" />
    </ScrollView>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    screen: {
      ...getPageSectionStyle(),
      flexGrow: 1,
      justifyContent: "center",
      alignItems: "center",
      gap: AppLayout.compactGap,
    },
  }),
);
