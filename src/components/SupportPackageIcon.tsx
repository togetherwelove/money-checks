import { MaterialCommunityIcons } from "./AppIcons";
import { StyleSheet, View } from "react-native";

import { type SupportPackageCatalogItem, SupportUi } from "../constants/support";

export function SupportPackageIcon({ item }: { item: SupportPackageCatalogItem }) {
  return (
    <View style={[styles.container, { backgroundColor: item.iconBackgroundColor }]}>
      <MaterialCommunityIcons
        color={item.iconColor}
        name={item.iconName}
        size={SupportUi.iconSize}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: SupportUi.iconContainerSize,
    height: SupportUi.iconContainerSize,
    borderRadius: SupportUi.iconContainerRadius,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
});
