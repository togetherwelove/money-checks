import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { SeparatedRows } from "./SeparatedRows";

type SettingsGroupProps = {
  title?: string;
  description?: string;
  children: ReactNode;
};

export function SettingsHeading({ title, count }: { title: string; count?: string | number }) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <View style={styles.headingRow}>
      <Text accessibilityRole="header" style={styles.heading}>
        {title}
      </Text>
      {count != null ? <Text style={styles.count}>{count}</Text> : null}
    </View>
  );
}

export function SettingsRows({
  children,
  inset = false,
}: {
  children: ReactNode;
  inset?: boolean;
}) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <SeparatedRows
      divider={<View accessible={false} style={inset ? styles.divider : styles.innerDivider} />}
    >
      {children}
    </SeparatedRows>
  );
}

export function SettingsGroup({ title, description, children }: SettingsGroupProps) {
  useAppTheme();
  const styles = getSettingsGroupStyles();
  return (
    <View style={styles.section}>
      {title ? <SettingsHeading title={title} /> : null}
      <View style={styles.card}>
        <SettingsRows inset>{children}</SettingsRows>
      </View>
      {description ? (
        <Text {...AppTextBreakProps} style={styles.caption}>
          {description}
        </Text>
      ) : null}
    </View>
  );
}
