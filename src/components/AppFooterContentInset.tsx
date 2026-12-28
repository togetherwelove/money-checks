import { useContext } from "react";
import { StyleSheet, View } from "react-native";
import { BottomContentInsetContext } from "../contexts/BottomContentInsetContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { homeFooterInset } from "../constants/menu";

export function AppFooterContentInset() {
  const safeAreaInsets = useSafeAreaInsets();
  const contentInset = useContext(BottomContentInsetContext);
  const height = contentInset ?? homeFooterInset(safeAreaInsets.bottom);

  return <View pointerEvents="none" style={[styles.inset, { height }]} />;
}

const styles = StyleSheet.create({
  inset: {
    flexShrink: 0,
  },
});
