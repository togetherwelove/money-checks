import { createThemeValue } from "../lib/appTheme";
import { getMenuStyles } from "./menuStyles";
import { getAppColors } from "./colors";
import type { TextStyle, ViewStyle } from "react-native";

import { EntryComposerUi } from "./entryComposer";
import { AppLayout } from "./layout";
import { MenuDesign } from "./menuDesign";
import { getSettingsGroupStyles } from "./settingsGroupStyles";
import { SettingValueActionStyle } from "./uiStyles";

export const getEntryDetailLabelStyle = createThemeValue(
  (): TextStyle => ({ ...getMenuStyles().title, flexShrink: 0 }),
);
export const getEntryDetailValueStyle = createThemeValue(
  (): TextStyle => ({
    ...getMenuStyles().title,
    flexShrink: 1,
    fontWeight: "600",
    color: getAppColors().primary,
  }),
);
export const getEntryDetailHintStyle = createThemeValue(
  (): TextStyle => ({
    ...getSettingsGroupStyles().caption,
    paddingHorizontal: EntryComposerUi.detailsPadding,
  }),
);
export const getEntryDetailWarningStyle = createThemeValue(
  (): TextStyle => ({ ...getEntryDetailHintStyle(), color: getAppColors().expense }),
);
export const getEntryDetailInputStyle = createThemeValue(
  (): TextStyle => ({
    ...getEntryDetailValueStyle(),
    flex: 1,
    minWidth: 0,
    minHeight: EntryComposerUi.fieldHeight,
    paddingHorizontal: 0,
    paddingVertical: (EntryComposerUi.fieldHeight - MenuDesign.titleLineHeight) / 2,
    textAlign: "right",
  }),
);
export const EntryDetailRowStyle: ViewStyle = {
  minHeight: EntryComposerUi.fieldHeight,
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-between",
  gap: AppLayout.screenPadding,
};
export const EntryDetailFieldStyle: ViewStyle = { gap: AppLayout.compactGap };
export const EntryDetailMenuStyle: ViewStyle = {
  flex: 1,
  height: EntryComposerUi.fieldHeight,
  minWidth: EntryComposerUi.fieldHeight,
};
export const EntryDetailValueActionStyle: ViewStyle = {
  ...SettingValueActionStyle,
  flexShrink: 1,
  minWidth: 0,
  minHeight: EntryComposerUi.fieldHeight,
  justifyContent: "flex-end",
};

export const EntryDetailSectionsStyle: ViewStyle = { gap: EntryComposerUi.sheetSectionGap };
export const getEntryInputGroupStyle = createThemeValue(
  (): ViewStyle => ({
    backgroundColor: getAppColors().surfaceMuted,
    borderRadius: AppLayout.cardRadius,
    paddingHorizontal: EntryComposerUi.detailsPadding,
  }),
);
export const getEntryDetailContainerStyle = createThemeValue(
  (): ViewStyle => ({
    ...getEntryInputGroupStyle(),
    justifyContent: "center",
    minHeight: EntryComposerUi.fieldHeight + EntryComposerUi.detailsRowVerticalPadding * 2,
    paddingVertical: EntryComposerUi.detailsRowVerticalPadding,
  }),
);
