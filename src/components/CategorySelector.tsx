import { useEffect, useMemo, useState } from "react";
import { Alert, StyleSheet, Switch, Text, View } from "react-native";
import { CategoryCustomizerCopy, CategoryOrderCopy } from "../constants/categoryCustomizer";
import { AppLayout, SectionLayout } from "../constants/layout";
import { getEntryDetailLabelStyle } from "../constants/entryDetailStyles";
import { getAppColors } from "../constants/colors";
import { getSwitchAppearance } from "../constants/switchAppearance";
import { AppFontSize } from "../constants/typography";
import { useAppTheme } from "../hooks/useAppTheme";
import { useCustomCategories } from "../hooks/useCustomCategories";
import { useVisibleCategories } from "../hooks/useVisibleCategories";
import { createThemeValue } from "../lib/appTheme";
import { appStorage } from "../lib/appStorage";
import {
  type CategoryHistory,
  orderByCategoryUse,
  prefersFrequentCategories,
  setFrequentCategories,
} from "../lib/categoryFrequency";
import { dailyCategoryOrder } from "../lib/dailyCategoryOrder";
import type { CategoryDefinition } from "../types/category";
import type { LedgerEntryType } from "../types/ledger";
import { CategoryEditor } from "./categorySelector/CategoryEditor";
import { CategoryGrid } from "./categorySelector/CategoryGrid";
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
  disabled?: boolean;
  onDragChange?: (active: boolean) => void;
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
  disabled = false,
  onDragChange,
  onSelectCategory,
}: CategorySelectorProps) {
  useAppTheme();
  const styles = getStyles();
  const [editor, setEditor] = useState<{ category?: CategoryDefinition } | null>(null);
  const customization = useCustomCategories(entryType, bookId);
  const visible = useVisibleCategories(categories, customization);
  const canSort = Boolean(userId && bookId && history);
  const sortDisabled = disabled || customization.isSavingCategories;

  // Only opening the sheet or explicitly toggling can move a category under the user's finger.
  function readSorting() {
    const order = dailyCategoryOrder(appStorage, userId, bookId, history);
    return {
      order,
      automatic: !!order || (canSort && prefersFrequentCategories(appStorage, userId)),
    };
  }
  const [{ order, automatic }, setSorting] = useState(readSorting);
  useEffect(() => order?.save?.(), [order]);
  const orderLabel = automatic && !order ? CategoryOrderCopy.pending : CategoryOrderCopy.automatic;
  const uses = order?.counts;
  const displayed = useMemo(
    () => orderByCategoryUse(visible, uses?.[entryType]),
    [entryType, uses, visible],
  );
  const editable =
    Boolean(bookId) && !customization.isLoadingCategories && !customization.isSavingCategories;

  function changeAutomatic(enabled: boolean) {
    if (!canSort || sortDisabled || enabled === automatic) return;
    try {
      setFrequentCategories(appStorage, userId, enabled);
      setSorting(enabled ? readSorting() : { order: null, automatic: false });
    } catch {
      Alert.alert(CategoryOrderCopy.preferenceSaveError);
    }
  }

  function requestManualOrder() {
    if (sortDisabled) return;
    Alert.alert(CategoryOrderCopy.turnOffTitle, CategoryOrderCopy.turnOffMessage, [
      { text: CategoryCustomizerCopy.cancelAction, style: "cancel" },
      { text: CategoryOrderCopy.turnOffAction, onPress: () => changeAutomatic(false) },
    ]);
  }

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
    <View style={SectionLayout.group}>
      {title ? (
        <View style={SectionLayout.headingRow}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.title}>
              {title}
            </Text>
            {hint ? (
              <Text accessibilityLiveRegion="polite" style={styles.hint}>
                {hint}
              </Text>
            ) : null}
          </View>
          {canSort ? (
            <View style={styles.orderControl}>
              <Text accessible={false} style={styles.hint}>
                {orderLabel}
              </Text>
              <Switch
                accessibilityLabel={orderLabel}
                accessibilityHint={CategoryOrderCopy.automaticHint}
                {...getSwitchAppearance()}
                disabled={sortDisabled}
                value={automatic}
                onValueChange={changeAutomatic}
              />
            </View>
          ) : null}
        </View>
      ) : null}
      <CategoryGrid
        key={entryType}
        items={displayed}
        selectedCategoryId={selectedCategoryId}
        disabled={disabled}
        editable={editable}
        onSelect={onSelectCategory}
        onEdit={(category) => setEditor({ category })}
        onDelete={confirmDelete}
        onSaveOrder={customization.saveCategoryOrderIds}
        onTurnOffAutomatic={automatic ? requestManualOrder : undefined}
        onDragChange={onDragChange}
      />
      {editor && !disabled ? (
        <CategoryEditor
          category={editor.category}
          entryType={entryType}
          baseCategories={categories}
          categories={customization}
          onSaved={(category) => {
            if (!editor.category || selectedCategoryId === category.id) onSelectCategory(category);
          }}
          onClose={() => setEditor(null)}
        />
      ) : null}
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    hint: { color: getAppColors().mutedText, fontSize: AppFontSize.caption, flexShrink: 1 },
    title: getEntryDetailLabelStyle(),
    heading: {
      flexDirection: "row",
      alignItems: "center",
      flexShrink: 1,
      gap: SectionLayout.titleGap,
    },
    orderControl: { flexDirection: "row", alignItems: "center", gap: AppLayout.compactGap },
  }),
);
