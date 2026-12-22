import { useIsFocused } from "@react-navigation/native";
import { StyleSheet, Text } from "react-native";
import { getAppColors } from "../constants/colors";
import {
  type EntryAppendAction,
  EntryAppendCopy as Copy,
  EntryAppendUi as Ui,
} from "../constants/entryAppend";
import { AppLayout } from "../constants/layout";
import { OneLineTextFitProps } from "../constants/textLayout";
import { AppFontSize, AppLineHeight } from "../constants/typography";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";
import { tutorialTargets } from "../lib/tutorialTargets";
import { formatSelectedDateWithYear } from "../utils/calendar";
import { Feather } from "./AppIcons";
import { FooterButton } from "./FooterGlass";

export function LedgerEntryAddButton({
  selectedDate,
  disabled,
  onAdd,
  hintLabel,
  compact,
}: EntryAppendAction & { compact: boolean }) {
  useAppTheme();
  const styles = getStyles();
  const focused = useIsFocused();

  return (
    <FooterButton
      {...(focused && tutorialTargets.append)}
      primary
      accessibilityLabel={`${Copy.add}, ${formatSelectedDateWithYear(selectedDate)}`}
      accessibilityHint={hintLabel}
      disabled={disabled}
      onPress={onAdd}
      style={[styles.action, compact && styles.compact]}
    >
      <Feather name="plus" size={Ui.iconSize} color={getAppColors().onPrimary} />
      <Text {...OneLineTextFitProps} style={[styles.title, compact && styles.compactTitle]}>
        {Copy.add}
      </Text>
    </FooterButton>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    action: {
      flexDirection: "row",
      flexShrink: 1,
      gap: AppLayout.compactGap,
      paddingStart: Ui.paddingStart,
      paddingEnd: Ui.paddingEnd,
    },
    compact: { paddingStart: Ui.compactPadding, paddingEnd: Ui.compactPadding },
    title: {
      flexShrink: 1,
      color: getAppColors().onPrimary,
      fontSize: AppFontSize.label,
      lineHeight: AppLineHeight.label,
      fontWeight: "600",
    },
    compactTitle: { fontSize: AppFontSize.body },
  }),
);
