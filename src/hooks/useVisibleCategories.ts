import { useMemo } from "react";
import { sortCategoriesByOrderIds } from "../lib/customCategories";
import type { CategoryDefinition } from "../types/category";
import type { useCustomCategories } from "./useCustomCategories";

export function useVisibleCategories(
  base: readonly CategoryDefinition[],
  customization: ReturnType<typeof useCustomCategories>,
) {
  const {
    categoryOrderIds,
    customCategories,
    hiddenSystemCategoryIds,
    systemCategoryIconOverrides,
    systemCategoryLabelOverrides,
  } = customization;

  return useMemo(() => {
    const visible: CategoryDefinition[] = [];
    for (const category of base) {
      if (hiddenSystemCategoryIds.includes(category.id)) continue;
      const iconName = systemCategoryIconOverrides[category.id] ?? category.iconName;
      const label = systemCategoryLabelOverrides[category.id] ?? category.label;
      visible.push(
        iconName === category.iconName && label === category.label
          ? category
          : { ...category, iconName, label },
      );
    }
    visible.push(...customCategories);
    return categoryOrderIds.length ? sortCategoriesByOrderIds(visible, categoryOrderIds) : visible;
  }, [
    base,
    categoryOrderIds,
    customCategories,
    hiddenSystemCategoryIds,
    systemCategoryIconOverrides,
    systemCategoryLabelOverrides,
  ]);
}
