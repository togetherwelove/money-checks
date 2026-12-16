import { createThemeValue } from "../lib/appTheme";
import { StyleSheet } from "react-native";
import { getAppColors } from "./colors";
import { MenuDesign } from "./menuDesign";
import { getSettingsGroupStyles } from "./settingsGroupStyles";

export const getMenuStyles = createThemeValue(() =>
  StyleSheet.create({
    legalLinks: {
      ...getSettingsGroupStyles().linkRow,
      paddingVertical: MenuDesign.verticalPadding,
    },
    title: {
      color: getAppColors().text,
      fontSize: MenuDesign.titleFontSize,
      lineHeight: MenuDesign.titleLineHeight,
      fontWeight: MenuDesign.fontWeight,
    },
    body: {
      color: getAppColors().text,
      fontSize: MenuDesign.bodyFontSize,
      lineHeight: MenuDesign.bodyLineHeight,
    },
    description: {
      color: getAppColors().mutedText,
      fontSize: MenuDesign.descriptionFontSize,
      lineHeight: MenuDesign.descriptionLineHeight,
    },
    legalLinkLabel: { textDecorationLine: "underline" },
  }),
);
