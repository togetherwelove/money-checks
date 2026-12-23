import { StyleSheet, Text, View, type ViewProps } from "react-native";

import { getAppColors } from "../constants/colors";
import { AppMessages } from "../constants/messages";
import { ContentTextProps } from "../constants/textLayout";
import { getScreenTitleTextStyle } from "../constants/uiStyles";
import { useAppTheme } from "../hooks/useAppTheme";
import { createThemeValue } from "../lib/appTheme";

export function LedgerEntryEmptyState({ onLayout }: Pick<ViewProps, "onLayout">) {
  useAppTheme();
  const styles = getStyles();
  return (
    <View onLayout={onLayout} style={styles.container}>
      <Text {...ContentTextProps} style={styles.title}>
        {AppMessages.ledgerEmpty}
      </Text>
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    container: {
      flexGrow: 1,
      alignItems: "center",
      justifyContent: "center",
    },
    title: {
      ...getScreenTitleTextStyle(),
      color: getAppColors().mutedStrongText,
      textAlign: "center",
    },
  }),
);
