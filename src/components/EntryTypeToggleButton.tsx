import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { getAppColors } from "../constants/colors";
import { EntryComposerCopy } from "../constants/entryComposer";
import { EntryTypeToggleUi } from "../constants/entryRegistration";
import { CompactTextProps } from "../constants/textLayout";
import { useExpenseTextColor } from "../contexts/ExpenseTextColorContext";
import type { LedgerEntryType } from "../types/ledger";

type EntryTypeToggleButtonProps = {
  disabled?: boolean;
  dimWhenDisabled?: boolean;
  onSelectType: (type: LedgerEntryType) => void;
  selectedType: LedgerEntryType;
};

const ENTRY_DIRECTION_ORDER = ["expense", "income"] as const;

export function EntryTypeToggleButton({
  disabled = false,
  dimWhenDisabled = true,
  onSelectType,
  selectedType,
}: EntryTypeToggleButtonProps) {
  const styles = getStyles();
  useAppTheme();
  const expenseTextStyle = useExpenseTextColor().textStyle;

  return (
    <View style={[styles.container, disabled && dimWhenDisabled && styles.disabledContainer]}>
      {ENTRY_DIRECTION_ORDER.map((type) => {
        const isActive = type === selectedType;
        return (
          <Pressable
            key={type}
            accessibilityRole="tab"
            accessibilityState={{ disabled, selected: isActive }}
            disabled={disabled}
            onPress={() => {
              if (!disabled && !isActive) onSelectType(type);
            }}
            style={({ pressed }) => [
              styles.option,
              isActive && type === "expense" ? styles.activeExpenseOption : null,
              isActive && type === "income" ? styles.activeIncomeOption : null,
              pressed && styles.pressed,
            ]}
          >
            <Text
              {...CompactTextProps}
              style={[
                styles.optionLabel,
                isActive && type === "expense" ? expenseTextStyle : null,
                isActive && type === "income" ? styles.activeIncomeLabel : null,
                isActive ? styles.activeLabel : null,
              ]}
            >
              {EntryComposerCopy[type]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    disabledContainer: { backgroundColor: getAppColors().surfaceStrong },
    pressed: { backgroundColor: getAppColors().surfaceMuted },
    container: {
      alignItems: "center",
      alignSelf: "stretch",
      flexDirection: "row",
      minHeight: EntryTypeToggleUi.containerHeight,
      paddingHorizontal: 0,
    },
    option: {
      alignItems: "center",
      alignSelf: "stretch",
      borderBottomColor: getAppColors().transparent,
      borderBottomWidth: EntryTypeToggleUi.indicatorHeight,
      flex: 1,
      justifyContent: "center",
      minWidth: EntryTypeToggleUi.optionMinWidth,
      paddingHorizontal: EntryTypeToggleUi.optionPaddingHorizontal,
    },
    activeExpenseOption: {
      borderBottomColor: getAppColors().expense,
    },
    activeIncomeOption: {
      borderBottomColor: getAppColors().income,
    },
    optionLabel: {
      color: getAppColors().mutedText,
      marginHorizontal: EntryTypeToggleUi.labelMarginHorizontal,
      fontSize: EntryTypeToggleUi.labelFontSize,
      fontWeight: "700",
      lineHeight: EntryTypeToggleUi.labelLineHeight,
    },
    activeLabel: {
      fontWeight: "800",
    },
    activeIncomeLabel: {
      color: getAppColors().income,
      fontWeight: "800",
    },
  }),
);
