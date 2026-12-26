import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { CATEGORY_GRID_GAP, CATEGORY_PICKER_MIN_CELL_SIZE } from "../constants/categorySelector";
import { getEntryDetailLabelStyle } from "../constants/entryDetailStyles";
import { getAppColors } from "../constants/colors";
import { AppFontSize } from "../constants/typography";
import { useAppTheme } from "../hooks/useAppTheme";
import { useCustomCategories } from "../hooks/useCustomCategories";
import { useVisibleCategories } from "../hooks/useVisibleCategories";
import { createThemeValue } from "../lib/appTheme";
import { appStorage } from "../lib/appStorage";
import {
  type CategoryHistory,
  countCategoryUses,
  orderByCategoryUse,
  prefersFrequentCategories,
} from "../lib/categoryFrequency";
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
  userId: string;
  history?: CategoryHistory;
  hint?: string;
  bookId?: string | null;
  categories: readonly CategoryDefinition[];
  entryType: LedgerEntryType;
  selectedCategoryId: string;
  title?: string;
  onSelectCategory: (category: CategoryDefinition | null) => void;
};

export function CategorySelector({
  userId,
  history,
  hint,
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
  const visible = useVisibleCategories(categories, customization);
  // Snapshot both directions on sheet mount so realtime updates cannot move a touch target.
  const [uses] = useState(() =>
    bookId && history && prefersFrequentCategories(appStorage, userId)
      ? countCategoryUses(history, userId)
      : null,
  );
  const displayed = useMemo(
    () => orderByCategoryUse(visible, uses?.[entryType]),
    [entryType, uses, visible],
  );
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
      {title ? (
        <View style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
          {hint ? (
            <Text accessibilityLiveRegion="polite" style={styles.hint}>
              {hint}
            </Text>
          ) : null}
        </View>
      ) : null}
      <View
        onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}
        style={[styles.options, { height: gridHeight }]}
      >
        {displayed.map((category, index) => (
          <CategoryManageTile
            key={category.id}
            variant="entry"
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
    heading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: CATEGORY_GRID_GAP,
    },
    hint: { color: getAppColors().mutedText, fontSize: AppFontSize.caption, flexShrink: 1 },
    title: getEntryDetailLabelStyle(),
    options: { position: "relative", width: "100%", marginTop: CATEGORY_GRID_GAP },
  }),
);
