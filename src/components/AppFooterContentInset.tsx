import { useContext } from "react";
import { StyleSheet, View } from "react-native";
import { BottomContentInsetContext } from "../contexts/BottomContentInsetContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { FooterTabBarUi } from "../constants/menu";

export function AppFooterContentInset({
  reserveHomeActions = false,
}: {
  reserveHomeActions?: boolean;
} = {}) {
  const safeAreaInsets = useSafeAreaInsets();
  const contentInset = useContext(BottomContentInsetContext);
  const height =
    (reserveHomeActions ? null : contentInset) ??
    Math.max(safeAreaInsets.bottom, FooterTabBarUi.bottomGap) +
      FooterTabBarUi.buttonSize +
      FooterTabBarUi.contentBottomGap;

  return <View pointerEvents="none" style={[styles.inset, { height }]} />;
}

const styles = StyleSheet.create({
  inset: {
    flexShrink: 0,
  },
});
