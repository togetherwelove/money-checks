import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { SettingsHeading, SettingsRows } from "../appSettings/SettingsGroup";

type Props = { title?: string; description?: string; children: ReactNode };

export function ChatGptSection({ title, description, children }: Props) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <View style={styles.section}>
      {title ? <SettingsHeading title={title} /> : null}
      <View>
        <SettingsRows>{children}</SettingsRows>
        <View accessible={false} style={styles.divider} />
      </View>
      {description ? (
        <Text {...AppTextBreakProps} style={styles.caption}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}
