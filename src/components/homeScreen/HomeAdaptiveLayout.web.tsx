import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { ResponsiveLayout } from "../../constants/responsiveLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";
import type { HomeAdaptiveLayoutProps } from "./HomeAdaptiveLayout";

export function HomeAdaptiveLayout({
  calendar,
  transactionHeader,
  renderTransactions,
}: HomeAdaptiveLayoutProps) {
  useAppTheme();
  const styles = getStyles();
  const [split, setSplit] = useState(false);

  return (
    <View
      style={[styles.root, split && styles.workspace]}
      onLayout={({ nativeEvent }) =>
        setSplit(nativeEvent.layout.width >= ResponsiveLayout.webSplitMinWidth)
      }
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          flex: split ? 1 : "0 0 auto",
          minWidth: 0,
          overflowY: split ? "auto" : undefined,
        }}
      >
        <View style={[styles.calendar, split && styles.panel]}>{calendar}</View>
      </div>
      <View style={[styles.transactions, split && styles.panel]}>
        <View style={styles.transactionHeader}>{transactionHeader}</View>
        {renderTransactions()}
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    root: {
      flex: 1,
      width: "100%",
      maxWidth: ResponsiveLayout.workspaceMaxWidth,
      minHeight: 0,
      alignSelf: "center",
    },
    workspace: {
      flexDirection: "row",
      gap: ResponsiveLayout.webWorkspacePadding,
      padding: ResponsiveLayout.webWorkspacePadding,
      backgroundColor: getAppColors().surfaceMuted,
    },
    calendar: { paddingHorizontal: AppLayout.screenPadding },
    transactions: { flex: 1, minHeight: 0, minWidth: 0 },
    transactionHeader: { flexShrink: 0 },
    panel: {
      backgroundColor: getAppColors().screenBackground,
      borderColor: getAppColors().border,
      borderWidth: AppLayout.dividerWidth,
      borderRadius: AppLayout.cardRadius,
      paddingVertical: AppLayout.screenPadding,
    },
  }),
);
