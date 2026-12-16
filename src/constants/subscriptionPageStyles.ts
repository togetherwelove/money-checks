import { StyleSheet } from "react-native";
import { createThemeValue } from "../lib/appTheme";
import { getAppColors } from "./colors";
import { getSettingsGroupStyles, SettingsGroupDesign as Group } from "./settingsGroupStyles";
import { SubscriptionPageDesign as Design } from "./subscriptionPage";

export const getSubscriptionPageStyles = createThemeValue(() =>
  StyleSheet.create({
    intro: {
      gap: Group.titleGap,
      paddingHorizontal: Group.horizontalPadding,
      paddingTop: Group.verticalPadding,
    },
    headline: {
      color: getAppColors().text,
      fontSize: Design.headlineFontSize,
      lineHeight: Design.headlineLineHeight,
      fontWeight: "600",
    },
    description: getSettingsGroupStyles().description,
    benefits: { paddingHorizontal: Group.horizontalPadding },
    benefit: {
      flexDirection: "row",
      alignItems: "center",
      gap: Group.contentGap,
      paddingVertical: Design.benefitVerticalPadding,
    },
    benefitContent: { flex: 1, minWidth: 0, gap: Group.textGap },
    benefitTitle: { ...getSettingsGroupStyles().label, fontWeight: "500" },
    benefitValue: {
      ...getSettingsGroupStyles().label,
      color: getAppColors().primary,
      fontWeight: "600",
    },
    plan: {
      ...getSettingsGroupStyles().card,
      backgroundColor: getAppColors().surfaceMuted,
      padding: Group.horizontalPadding,
      gap: Group.verticalPadding,
    },
    planHeading: {
      ...getSettingsGroupStyles().valueRow,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      columnGap: Group.contentGap,
    },
    planTitle: { ...getSettingsGroupStyles().label, fontWeight: "600" },
    price: {
      color: getAppColors().text,
      fontSize: Design.priceFontSize,
      lineHeight: Design.priceLineHeight,
      fontWeight: "600",
    },
    activeState: {
      ...getSettingsGroupStyles().label,
      color: getAppColors().primary,
      textAlign: "center",
      paddingVertical: Group.rowVerticalPadding,
    },
    details: { gap: Group.titleGap, paddingHorizontal: Group.horizontalPadding },
    legalLinks: {
      ...getSettingsGroupStyles().linkRow,
      paddingTop: Group.titleGap,
    },
  }),
);
