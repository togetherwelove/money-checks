import { createThemeValue } from "../lib/appTheme";
import { StyleSheet } from "react-native";
import { getAppColors } from "./colors";
import { AppLayout, SectionLayout } from "./layout";
import { EntryComposerUi } from "./entryComposer";
import { SettingsGroupDesign } from "./settingsGroupStyles";
import { AppFontSize, AppLineHeight } from "./typography";
import {
  getFormLabelTextStyle,
  getSupportingTextStyle,
  getUnderlineFormInputTextStyle,
} from "./uiStyles";

export const getAssetStyles = createThemeValue(() =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: getAppColors().screenBackground },
    content: {
      paddingHorizontal: SectionLayout.horizontalPadding,
      paddingVertical: AppLayout.cardContentPadding,
      gap: AppLayout.cardContentPadding,
      width: "100%",
      maxWidth: AppLayout.pageContentMaxWidth,
      alignSelf: "center",
    },
    section: SectionLayout.group,
    memberGroups: {
      paddingTop: AppLayout.cardContentPadding,
      gap: SettingsGroupDesign.sectionGap,
    },
    card: {
      padding: AppLayout.cardContentPadding,
      borderRadius: AppLayout.cardRadius,
      backgroundColor: getAppColors().surfaceMuted,
      gap: AppLayout.cardGap,
    },
    assetCard: {
      backgroundColor: getAppColors().surface,
      borderWidth: AppLayout.dividerWidth,
      borderColor: getAppColors().border,
    },
    assetCardPressed: { backgroundColor: getAppColors().surfaceStrong },
    summaryCard: { padding: AppLayout.cardGap, gap: AppLayout.compactGap },
    scopeControl: {
      alignItems: "center",
      flexDirection: "row",
      gap: AppLayout.compactGap,
      flexShrink: 1,
    },
    summaryBreakdown: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: AppLayout.cardGap,
      marginTop: AppLayout.compactGap,
      paddingTop: AppLayout.cardGap,
      borderTopWidth: AppLayout.dividerWidth,
      borderTopColor: getAppColors().border,
    },
    summaryMetric: {
      flexBasis: AppLayout.summaryCardMinWidth,
      flexGrow: 1,
      gap: AppLayout.compactGap,
    },
    assetTint: { backgroundColor: getAppColors().assetTint },
    debtTint: { backgroundColor: getAppColors().debtTint },
    row: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: AppLayout.cardGap,
      minHeight: EntryComposerUi.fieldHeight,
      paddingVertical: AppLayout.compactGap,
    },
    assetHeadingRow: { minHeight: 0, paddingVertical: 0 },
    assetCardAmount: { flexShrink: 0 },
    listBalance: {
      color: getAppColors().text,
      fontSize: AppFontSize.label,
      lineHeight: AppLineHeight.label,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
    },
    wrap: { flexDirection: "row", flexWrap: "wrap", gap: AppLayout.cardGap },
    grow: { flex: 1 },
    title: {
      color: getAppColors().text,
      fontSize: EntryComposerUi.sheetFieldFontSize,
      fontWeight: "600",
    },
    amount: {
      color: getAppColors().primary,
      fontSize: EntryComposerUi.sheetAmountFontSize,
      fontWeight: "700",
    },
    text: { color: getAppColors().text, fontSize: EntryComposerUi.sheetFieldFontSize },
    hint: getSupportingTextStyle(),
    label: getFormLabelTextStyle(),
    inputFrame: { justifyContent: "center" },
    input: { ...getUnderlineFormInputTextStyle(), minHeight: EntryComposerUi.sheetFieldHeight },
    inputWithClear: { paddingEnd: AppLayout.minimumTouchSize },
    clearButton: {
      position: "absolute",
      end: 0,
      width: AppLayout.minimumTouchSize,
      height: AppLayout.minimumTouchSize,
      alignItems: "center",
      justifyContent: "center",
    },
    chip: {
      padding: AppLayout.cardGap,
      borderRadius: AppLayout.cardRadius,
      backgroundColor: getAppColors().surfaceMuted,
    },
    selected: { backgroundColor: getAppColors().primary },
    debtHeading: {
      color: getAppColors().expense,
      fontSize: EntryComposerUi.sheetFieldFontSize,
      fontWeight: "600",
    },
    selectedText: { color: getAppColors().onPrimary },
    error: { ...getSupportingTextStyle(), color: getAppColors().expense },
    action: {
      color: getAppColors().primary,
      fontSize: EntryComposerUi.sheetFieldFontSize,
      fontWeight: "600",
    },
    delete: { color: getAppColors().expense, fontSize: EntryComposerUi.sheetFieldFontSize },
    disabled: { opacity: EntryComposerUi.disabledOpacity },
  }),
);
