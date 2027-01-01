import {
  CircularProgressIndicator,
  FilledIconButton,
  Host,
  Icon,
  IconButton,
  SegmentedButton,
  SingleChoiceSegmentedButtonRow,
  Text,
} from "@expo/ui/jetpack-compose";
import { semantics, size } from "@expo/ui/jetpack-compose/modifiers";
import { StyleSheet, Text as HeaderTitle, View } from "react-native";

import { getAppColors } from "../../constants/colors";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import { EntryComposerCopy as Copy, EntryComposerUi as Ui } from "../../constants/entryComposer";
import { AppLayout } from "../../constants/layout";
import { useExpenseTextColor } from "../../contexts/ExpenseTextColorContext";
import type { EntryComposerHeaderProps } from "./EntryComposerHeader.types";

const closeIcon = require("../../../assets/native-icons/close.xml");
const checkIcon = require("../../../assets/native-icons/check.xml");

export function EntryComposerHeader({
  title,
  centerContent,
  type = "expense",
  onSelectType,
  typeDisabled = false,
  saving = false,
  actionDisabled = false,
  actionLabel,
  actionRef,
  onAction,
  onClose,
}: EntryComposerHeaderProps) {
  const colorScheme = useAppTheme();
  const colors = getAppColors();
  const styles = getStyles();
  const { textColor } = useExpenseTextColor();
  return (
    <View style={styles.header}>
      <Host style={styles.button} colorScheme={colorScheme}>
        <IconButton
          enabled={!saving}
          onClick={() => {
            if (!saving) onClose();
          }}
        >
          <Icon source={closeIcon} size={Ui.sheetIconSize} contentDescription={Copy.closeSheet} />
        </IconButton>
      </Host>
      {centerContent ? (
        <View style={styles.centerSlot}>{centerContent}</View>
      ) : title ? (
        <HeaderTitle accessibilityRole="header" numberOfLines={1} style={styles.title}>
          {title}
        </HeaderTitle>
      ) : (
        <Host style={styles.picker} colorScheme={colorScheme} seedColor={colors.primary}>
          <SingleChoiceSegmentedButtonRow>
            <SegmentedButton
              selected={type === "expense"}
              enabled={!typeDisabled}
              onClick={() => {
                if (!typeDisabled) onSelectType?.("expense");
              }}
            >
              <SegmentedButton.Label>
                <Text style={styles.segmentLabel} color={textColor}>
                  {Copy.expense}
                </Text>
              </SegmentedButton.Label>
            </SegmentedButton>
            <SegmentedButton
              selected={type === "income"}
              enabled={!typeDisabled}
              onClick={() => {
                if (!typeDisabled) onSelectType?.("income");
              }}
            >
              <SegmentedButton.Label>
                <Text style={styles.segmentLabel} color={colors.income}>
                  {Copy.income}
                </Text>
              </SegmentedButton.Label>
            </SegmentedButton>
          </SingleChoiceSegmentedButtonRow>
        </Host>
      )}
      {onAction ? (
        <View ref={actionRef} collapsable={!actionRef} style={styles.button}>
          <Host style={styles.button} colorScheme={colorScheme} seedColor={colors.primary}>
            <FilledIconButton
              enabled={!actionDisabled && !saving}
              modifiers={[semantics({ contentDescription: actionLabel })]}
              onClick={() => {
                if (!actionDisabled && !saving) onAction();
              }}
            >
              {saving ? (
                <CircularProgressIndicator modifiers={[size(Ui.sheetIconSize, Ui.sheetIconSize)]} />
              ) : (
                <Icon source={checkIcon} size={Ui.sheetIconSize} contentDescription={actionLabel} />
              )}
            </FilledIconButton>
          </Host>
        </View>
      ) : (
        <View style={styles.button} />
      )}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    centerSlot: { flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center" },
    segmentLabel: { fontSize: Ui.sheetSegmentFontSize },
    title: {
      flex: 1,
      textAlign: "center",
      color: getAppColors().text,
      fontSize: Ui.sheetFieldFontSize,
      fontWeight: "600",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: AppLayout.cardGap,
      padding: Ui.sheetPadding,
    },
    button: { width: Ui.sheetControlSize, height: Ui.sheetControlSize },
    picker: { flex: 1, height: Ui.sheetControlSize },
  }),
);
