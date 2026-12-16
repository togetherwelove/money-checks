import type { ReactNode } from "react";
import { View } from "react-native";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import { AppFooterContentInset } from "../AppFooterContentInset";
import { KeyboardAwareScrollView } from "../KeyboardAwareScrollView";

type SettingsPageProps = {
  children: ReactNode;
  screenTitle?: ReactNode;
  footer?: ReactNode;
};

export function SettingsPage({ children, screenTitle, footer }: SettingsPageProps) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <KeyboardAwareScrollView
      style={styles.screen}
      contentContainerStyle={[styles.page, styles.pageStretch]}
      removeClippedSubviews={false}
    >
      {screenTitle}
      <View style={styles.sections}>{children}</View>
      {footer}
      <AppFooterContentInset />
    </KeyboardAwareScrollView>
  );
}
