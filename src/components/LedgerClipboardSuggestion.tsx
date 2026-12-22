import { Animated, Pressable, StyleSheet, Text, View } from "react-native";

import { CardSmsClipboardCopy } from "../constants/cardSmsClipboard";
import { getAppColors } from "../constants/colors";
import { EntryAppendCopy as Copy, EntryAppendUi as Ui } from "../constants/entryAppend";
import { HeaderActionUi } from "../constants/headerActions";
import { AppLayout } from "../constants/layout";
import { getLedgerEntryRowStyles, LedgerEntryRowUi } from "../constants/ledgerEntryRow";
import { ReadingTextProps } from "../constants/textLayout";
import { EntryHintTypography } from "../constants/typography";
import { useExpenseTextColor } from "../contexts/ExpenseTextColorContext";
import { useAppTheme } from "../hooks/useAppTheme";
import { useClipboardExpansionAnimation } from "../hooks/useClipboardExpansionAnimation";
import { createThemeValue } from "../lib/appTheme";
import type { CardSmsClipboardDraft } from "../lib/cardSmsClipboardImport";
import { formatEntryMetaDate, formatSelectedDateWithYear } from "../utils/calendar";
import { formatCurrency } from "../utils/currency";
import { Feather } from "./AppIcons";

type Props = {
  draft: CardSmsClipboardDraft;
  selectedDate: string;
  onReview: () => void;
  onDismiss: () => void;
};

export function LedgerClipboardSuggestion({ draft, selectedDate, onReview, onDismiss }: Props) {
  useAppTheme();
  const styles = getStyles();
  const row = getLedgerEntryRowStyles();
  const opacity = useClipboardExpansionAnimation(true);
  const expenseText = useExpenseTextColor().textStyle;
  const draftDate = draft.date ?? selectedDate;
  const date = formatSelectedDateWithYear(draftDate);
  const shortDate =
    draftDate.split("-")[0] === selectedDate.split("-")[0] ? formatEntryMetaDate(draftDate) : date;
  const amount = formatCurrency(Number(draft.amount));

  return (
    <Animated.View accessibilityLiveRegion="polite" style={[styles.card, { opacity }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${draft.content}, ${amount}, ${date}, ${Copy.review}`}
        onPress={onReview}
        style={({ pressed }) => [styles.action, pressed && styles.pressed]}
      >
        <View style={row.leadingIcon}>
          <Feather
            name="clipboard"
            size={LedgerEntryRowUi.iconSize}
            color={getAppColors().primary}
          />
        </View>
        <View style={styles.details}>
          <View style={styles.description}>
            <Text {...ReadingTextProps} numberOfLines={Ui.previewTitleLines} style={row.content}>
              {draft.content}
            </Text>
            <Text {...ReadingTextProps} style={styles.hint}>
              {Copy.copied(shortDate, draft.type === "income")}
            </Text>
          </View>
          <View style={styles.amountBlock}>
            <Text
              {...ReadingTextProps}
              style={[row.amount, draft.type === "income" ? styles.income : expenseText]}
            >
              {amount}
            </Text>
            <Text {...ReadingTextProps} style={styles.review}>
              {Copy.review}
            </Text>
          </View>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={CardSmsClipboardCopy.dismissSuggestion}
        onPress={onDismiss}
        style={({ pressed }) => [styles.dismiss, pressed && styles.pressed]}
      >
        <Feather name="x" size={LedgerEntryRowUi.iconSize} color={getAppColors().mutedText} />
      </Pressable>
    </Animated.View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    card: {
      flexDirection: "row",
      alignItems: "center",
      marginHorizontal: AppLayout.screenPadding,
      marginVertical: AppLayout.compactGap,
      borderWidth: AppLayout.dividerWidth,
      borderRadius: Ui.previewRadius,
      borderColor: getAppColors().clipboardBorder,
      backgroundColor: getAppColors().clipboardBackground,
      overflow: "hidden",
    },
    action: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      minHeight: Ui.previewHeight - AppLayout.dividerWidth * 2,
      gap: AppLayout.listItemGap,
      paddingHorizontal: AppLayout.screenPadding,
      paddingVertical: getLedgerEntryRowStyles().row.paddingVertical,
    },
    details: { ...getLedgerEntryRowStyles().body, flex: 1 },
    description: { ...getLedgerEntryRowStyles().textBlock, flexBasis: Ui.previewDescriptionBasis },
    amountBlock: {
      alignItems: "flex-end",
      marginLeft: "auto",
      maxWidth: "100%",
      gap: getLedgerEntryRowStyles().textBlock.gap,
    },
    hint: { ...getLedgerEntryRowStyles().meta, ...EntryHintTypography },
    review: {
      ...getLedgerEntryRowStyles().meta,
      ...EntryHintTypography,
      color: getAppColors().primary,
    },
    income: { color: getAppColors().clipboardIncome },
    dismiss: {
      width: HeaderActionUi.buttonSize,
      height: HeaderActionUi.buttonSize,
      alignItems: "center",
      justifyContent: "center",
    },
    pressed: { backgroundColor: getAppColors().surfaceStrong },
  }),
);
