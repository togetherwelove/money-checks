import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";

import { getAppColors } from "../../constants/colors";
import { AppLayout } from "../../constants/layout";
import { ResponsiveLayout } from "../../constants/responsiveLayout";
import { useAppTheme } from "../../hooks/useAppTheme";
import { createThemeValue } from "../../lib/appTheme";

type Props = {
  hidden?: boolean;
  calendar: ReactNode;
  transactionHeader: ReactNode;
  renderTransactions: () => ReactNode;
};

export function HomeAdaptiveLayout({
  hidden = false,
  calendar,
  transactionHeader,
  renderTransactions,
}: Props) {
  const styles = getStyles();
  useAppTheme();
  const [width, setWidth] = useState(0);
  const split = width >= ResponsiveLayout.splitViewMinWidth;

  return (
    <View
      aria-hidden={hidden}
      pointerEvents={hidden ? "none" : "auto"}
      style={[styles.workspace, split && styles.columns, hidden && styles.hidden]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View style={[styles.calendarContent, split && styles.calendarPane]}>{calendar}</View>
      <View style={[styles.transactions, split && styles.splitTransactions]}>
        <View style={styles.headerContent}>{transactionHeader}</View>
        {/* A covered ScrollView can still draw its iOS scroll edge over the year grid. */}
        {hidden ? null : renderTransactions()}
      </View>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    workspace: {
      flex: 1,
      minHeight: 0,
      width: "100%",
      maxWidth: ResponsiveLayout.workspaceMaxWidth,
      alignSelf: "center",
    },
    // Keep the month measurable for the zoom while the year is the first native child.
    hidden: { opacity: 0 },
    columns: { flexDirection: "row", gap: ResponsiveLayout.paneGap },
    calendarPane: { flex: 1, minWidth: 0 },
    calendarContent: { flexShrink: 0, paddingHorizontal: AppLayout.screenPadding },
    headerContent: { flexShrink: 0 },
    transactions: { flex: 1, minHeight: 0, minWidth: 0 },
    splitTransactions: {
      borderLeftWidth: AppLayout.dividerWidth,
      borderLeftColor: getAppColors().border,
    },
  }),
);
