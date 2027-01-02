import { StyleSheet } from "react-native";
import { createThemeValue } from "../lib/appTheme";
import { getAppColors } from "./colors";
import { AppLayout } from "./layout";
import { AppFontSize, AppLineHeight } from "./typography";

export const getPaymentAssetStyles = createThemeValue(() => {
  const colors = getAppColors();
  return StyleSheet.create({
    choices: { flexDirection: "row", gap: AppLayout.listItemGap },
    tile: {
      flex: 1,
      minWidth: 0,
      minHeight: AppLayout.minimumTouchSize,
      alignItems: "center",
      justifyContent: "center",
      gap: AppLayout.compactGap,
      paddingHorizontal: AppLayout.compactGap,
      paddingVertical: AppLayout.screenPadding,
      borderWidth: AppLayout.dividerWidth,
      borderRadius: AppLayout.cardRadius,
      borderColor: colors.border,
    },
    selected: { borderColor: colors.primary, backgroundColor: colors.assetTint },
    name: {
      fontSize: AppFontSize.caption,
      lineHeight: AppLineHeight.caption,
      color: colors.text,
      textAlign: "center",
    },
    active: { color: colors.primary, fontWeight: "600" },
    caption: {
      flexShrink: 1,
      fontSize: AppFontSize.caption,
      lineHeight: AppLineHeight.caption,
      color: colors.mutedText,
    },
    right: { flexDirection: "row", alignItems: "center", gap: AppLayout.compactGap, flexShrink: 1 },
    note: {
      flexShrink: 1,
      color: colors.text,
      fontSize: AppFontSize.body,
      lineHeight: AppLineHeight.body,
    },
  });
});
