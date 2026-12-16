import { AppFontSize } from "../../constants/typography";
import { getSettingsGroupStyles, SettingsGroupDesign } from "../../constants/settingsGroupStyles";
import { createThemeValue } from "../../lib/appTheme";
import { StyleSheet } from "react-native";

import { getAppColors } from "../../constants/colors";

export const getSharedLedgerPanelStyles = createThemeValue(() =>
  StyleSheet.create({
    currentBookCapsule: {
      ...getSettingsGroupStyles().card,
      ...getSettingsGroupStyles().row,
      minHeight: SettingsGroupDesign.singleLineHeight,
      gap: SettingsGroupDesign.textGap,
    },
    otherBookRow: { ...getSettingsGroupStyles().inlineRow, gap: SettingsGroupDesign.titleGap },
    bookName: { ...getSettingsGroupStyles().label, flexShrink: 1 },
    bookNameHeaderTitle: {
      flex: 1,
    },
    bookNameRow: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
      gap: SettingsGroupDesign.titleGap,
    },
    bookNameEditRow: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "stretch",
      flex: 1,
      gap: SettingsGroupDesign.titleGap,
    },
    bookNameHeaderInput: {
      ...getSettingsGroupStyles().input,
      flex: 1,
    },
    bookNameActionSlot: {
      alignItems: "flex-end",
      justifyContent: "center",
    },
    bookNameCancelAction: {
      color: getAppColors().mutedText,
      fontSize: AppFontSize.body,
      fontWeight: "700",
    },
    ledgerBookItemContent: { flex: 1, minWidth: 0 },
    ledgerBookItemName: { ...getSettingsGroupStyles().label, flexShrink: 1 },
    ledgerBookItemMeta: {
      color: getAppColors().mutedStrongText,
      fontSize: AppFontSize.caption,
      fontWeight: "600",
    },
    disconnectActionRow: {
      alignSelf: "flex-end",
      paddingHorizontal: SettingsGroupDesign.horizontalPadding,
    },
  }),
);
