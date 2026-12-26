import { AppFontSize } from "../../constants/typography";
import { createThemeValue } from "../../lib/appTheme";
import { useAppTheme } from "../../hooks/useAppTheme";
import { Feather } from "../AppIcons";
import { View, StyleSheet, Text } from "react-native";

import {
  CATEGORY_ICON_LABEL_GAP,
  CATEGORY_ICON_SIZE,
  CATEGORY_ITEM_PADDING_HORIZONTAL,
  CATEGORY_ITEM_PADDING_VERTICAL,
  CategoryTileDesign,
} from "../../constants/categorySelector";
import { AppLayout } from "../../constants/layout";
import { getAppColors } from "../../constants/colors";
import { CompactTextProps } from "../../constants/textLayout";
import type { CategoryDefinition } from "../../types/category";

type CategoryGridItemProps = {
  category: CategoryDefinition;
  variant: "entry" | "manage" | "filter";
  isActive: boolean;
};

export function CategoryGridItem({ category, variant, isActive }: CategoryGridItemProps) {
  const styles = getStyles();
  useAppTheme();
  const filter = variant === "filter";
  return (
    <View
      style={[
        styles.option,
        variant === "manage" && styles.editable,
        filter && styles.filter,
        isActive && styles.activeOption,
      ]}
    >
      <Feather
        color={isActive ? getAppColors().primary : getAppColors().mutedText}
        name={category.iconName}
        size={CATEGORY_ICON_SIZE}
      />
      <Text
        {...CompactTextProps}
        adjustsFontSizeToFit
        minimumFontScale={CategoryTileDesign.labelMinimumScale}
        numberOfLines={2}
        style={[
          styles.optionText,
          filter && styles.filterLabel,
          isActive && styles.activeOptionText,
        ]}
      >
        {category.label}
      </Text>
      {filter && isActive ? (
        <View style={styles.badge}>
          <Feather
            name="check"
            size={CategoryTileDesign.filterCheckSize}
            color={getAppColors().onPrimary}
          />
        </View>
      ) : null}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    option: {
      flexGrow: 1,
      flexShrink: 1,
      paddingHorizontal: CATEGORY_ITEM_PADDING_HORIZONTAL,
      paddingVertical: CATEGORY_ITEM_PADDING_VERTICAL,
      borderWidth: AppLayout.dividerWidth,
      borderColor: getAppColors().transparent,
      borderRadius: CategoryTileDesign.radius,
      alignItems: "center",
      justifyContent: "center",
      gap: CATEGORY_ICON_LABEL_GAP,
    },
    editable: { borderColor: getAppColors().border },
    filter: { minHeight: CategoryTileDesign.filterMinHeight },
    filterLabel: { fontSize: AppFontSize.body },
    badge: {
      position: "absolute",
      top: AppLayout.compactGap,
      right: AppLayout.compactGap,
      alignItems: "center",
      justifyContent: "center",
      width: CategoryTileDesign.filterBadgeSize,
      height: CategoryTileDesign.filterBadgeSize,
      borderRadius: CategoryTileDesign.filterBadgeSize / 2,
      backgroundColor: getAppColors().primary,
    },
    optionText: {
      flexShrink: 1,
      color: getAppColors().text,
      fontSize: AppFontSize.caption,
      fontWeight: "600",
      textAlign: "center",
    },
    activeOption: {
      borderColor: getAppColors().primary,
      backgroundColor: getAppColors().surfaceStrong,
    },
    activeOptionText: {
      color: getAppColors().primary,
      fontWeight: "700",
    },
  }),
);
