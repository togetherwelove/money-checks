import type { ReactNode } from "react";
import { Text, View } from "react-native";
import {
  getEntryDetailContainerStyle,
  getEntryDetailHintStyle,
  getEntryDetailWarningStyle,
} from "../../constants/entryDetailStyles";
import { getSettingsGroupStyles } from "../../constants/settingsGroupStyles";
import { AppTextBreakProps } from "../../constants/textLayout";
import { useAppTheme } from "../../hooks/useAppTheme";

export function EntryDetailCaption({ children, warning }: { children: string; warning?: boolean }) {
  useAppTheme();
  return (
    <Text
      {...AppTextBreakProps}
      style={warning ? getEntryDetailWarningStyle() : getEntryDetailHintStyle()}
    >
      {children}
    </Text>
  );
}

export function EntryDetailCard({
  children,
  description,
  warning,
}: {
  children: ReactNode;
  description?: string;
  warning?: boolean;
}) {
  useAppTheme();
  return (
    <View style={getSettingsGroupStyles().section}>
      <View style={getEntryDetailContainerStyle()}>{children}</View>
      {description ? (
        <EntryDetailCaption warning={warning}>{description}</EntryDetailCaption>
      ) : null}
    </View>
  );
}
