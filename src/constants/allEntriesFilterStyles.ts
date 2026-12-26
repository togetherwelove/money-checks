import { StyleSheet } from "react-native";
import { createThemeValue } from "../lib/appTheme";
import { getAppColors } from "./colors";
import { AllEntriesFilterDesign as Design, AllEntriesFilterUi as Ui } from "./allEntries";
import { getSettingsGroupStyles, SettingsGroupDesign as Group } from "./settingsGroupStyles";
import { AppLayout } from "./layout";
export const getAllEntriesFilterStyles = createThemeValue(() =>
  StyleSheet.create({
    section: { gap: Group.contentGap },
    heading: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: Group.titleGap,
    },
    title: { ...getSettingsGroupStyles().label, fontWeight: "600" },
    count: { color: getAppColors().mutedText, fontSize: Ui.sectionLabelFontSize },
    options: { flexDirection: "row", flexWrap: "wrap", gap: Group.titleGap },
    typeOptions: { flexDirection: "row", gap: Group.titleGap },
    typeOption: { flexBasis: 0, minWidth: 0 },
    option: {
      flexBasis: "30%",
      flexGrow: 1,
      borderWidth: Group.borderWidth,
      borderColor: getAppColors().border,
      borderRadius: Ui.filterButtonMinimumHeight / 2,
      minHeight: Ui.filterButtonMinimumHeight,
      paddingHorizontal: Ui.categoryChipHorizontalPadding,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: getAppColors().surface,
    },
    optionLabel: { color: getAppColors().mutedText, fontSize: Ui.typeOptionFontSize },
    selected: {
      backgroundColor: getAppColors().surfaceStrong,
      borderColor: getAppColors().primary,
    },
    selectedLabel: { color: getAppColors().primary, fontWeight: "600" },
    dateFields: { flexDirection: "row", gap: Group.titleGap },
    dateField: {
      flex: 1,
      minWidth: 0,
      gap: Group.textGap,
      padding: Group.verticalPadding,
      borderRadius: Design.tileRadius,
      borderWidth: Group.borderWidth,
      borderColor: getAppColors().border,
      backgroundColor: getAppColors().surfaceMuted,
    },
    dateCaption: { color: getAppColors().mutedText, fontSize: Group.descriptionFontSize },
    dateValue: { ...getSettingsGroupStyles().label, fontWeight: "500" },
    calendar: {
      backgroundColor: getAppColors().surfaceMuted,
      borderRadius: Design.tileRadius,
      padding: AppLayout.compactGap,
    },
    grid: { gap: Group.titleGap },
    gridRow: { flexDirection: "row", gap: Group.titleGap },
    gridCell: { flex: 1, minWidth: 0 },
    gridButton: { flexGrow: 1 },
  }),
);
