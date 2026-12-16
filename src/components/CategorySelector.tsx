import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CATEGORY_GRID_GAP, CATEGORY_PICKER_MIN_CELL_SIZE } from "../constants/categorySelector";
import { getEntryDetailLabelStyle } from "../constants/entryDetailStyles";
import { useAppTheme } from "../hooks/useAppTheme";
import { useCustomCategories } from "../hooks/useCustomCategories";
import { useVisibleCategories } from "../hooks/useVisibleCategories";
import { createThemeValue } from "../lib/appTheme";
import {
  resolveCategoryGridHeight,
  resolveCategoryGridMetrics,
  resolveCategoryGridPosition,
} from "../lib/categoryGrid";
import type { CategoryDefinition } from "../types/category";
import type { LedgerEntryType } from "../types/ledger";
import { CategoryEditor } from "./categorySelector/CategoryEditor";
import { CategoryManageTile } from "./categorySelector/CategoryManageTile";
import { confirmCategoryDeletion } from "./categorySelector/confirmCategoryDeletion";

type CategorySelectorProps = {
  bookId?: string | null;
  categories: readonly CategoryDefinition[];
  entryType: LedgerEntryType;
  selectedCategoryId: string;
  title?: string;
  onSelectCategory: (category: CategoryDefinition | null) => void;
};

export function CategorySelector({
  bookId = null,
  categories,
  entryType,
  selectedCategoryId,
  title,
  onSelectCategory,
}: CategorySelectorProps) {
  useAppTheme();
  const styles = getStyles();
  const [gridWidth, setGridWidth] = useState(0);
  const [editingCategory, setEditingCategory] = useState<CategoryDefinition | null>(null);
  const customization = useCustomCategories(entryType, bookId);
  const displayed = useVisibleCategories(categories, customization);
  const { cellSize, columns } = resolveCategoryGridMetrics(
    gridWidth,
    CATEGORY_PICKER_MIN_CELL_SIZE,
  );
  const gridHeight = resolveCategoryGridHeight(displayed.length, cellSize, columns);

  function confirmDelete(category: CategoryDefinition) {
    return confirmCategoryDeletion({
      bookId,
      category,
      customization,
      onDeleted: () => {
        if (selectedCategoryId === category.id) onSelectCategory(null);
      },
    });
  }

  return (
    <View style={styles.container}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <View
        onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
        style={[styles.options, { height: gridHeight }]}
      >
        {displayed.map((category, index) => (
          <CategoryManageTile
            key={category.id}
            category={category}
            cellSize={cellSize}
            position={resolveCategoryGridPosition(index, cellSize, columns)}
            isSelected={selectedCategoryId === category.id}
            onPress={() => onSelectCategory(category)}
            onEdit={setEditingCategory}
            onDelete={confirmDelete}
          />
        ))}
      </View>
      {editingCategory ? (
        <CategoryEditor
          key={editingCategory.id}
          category={editingCategory}
          entryType={entryType}
          baseCategories={categories}
          categories={customization}
          onSaved={(category) => {
            if (selectedCategoryId === category.id) onSelectCategory(category);
          }}
          onClose={() => setEditingCategory(null)}
        />
      ) : null}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    container: { gap: CATEGORY_GRID_GAP },
    title: getEntryDetailLabelStyle(),
    options: { position: "relative", width: "100%", marginTop: CATEGORY_GRID_GAP },
  }),
);
