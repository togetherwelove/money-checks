import { useState } from "react";
import { AppSettingsCopy as Copy } from "../../constants/appSettings";
import { CATEGORY_OPTIONS } from "../../constants/categories";
import {
  CategoryContextMenuCopy,
  CategoryCustomizerCopy,
  CUSTOM_CATEGORY_DEFAULT_ICON,
} from "../../constants/categoryCustomizer";
import type { useCustomCategories } from "../../hooks/useCustomCategories";
import {
  createCustomCategory,
  normalizeCustomCategoryLabel,
  resolveCustomCategoryError,
} from "../../lib/customCategories";
import type { CategoryDefinition, CategoryIconName } from "../../types/category";
import type { LedgerEntryType } from "../../types/ledger";
import { CategoryCreateModal } from "./CategoryCreateModal";

export function CategoryEditor({
  categories,
  entryType,
  category,
  baseCategories = CATEGORY_OPTIONS[entryType],
  onSaved,
  onClose,
}: {
  category?: CategoryDefinition;
  baseCategories?: readonly CategoryDefinition[];
  onSaved?: (category: CategoryDefinition) => void;
  categories: ReturnType<typeof useCustomCategories>;
  entryType: LedgerEntryType;
  onClose: () => void;
}) {
  const [label, setLabel] = useState(category?.label ?? "");
  const [iconName, setIconName] = useState<CategoryIconName>(
    category?.iconName ?? CUSTOM_CATEGORY_DEFAULT_ICON,
  );
  const [error, setError] = useState<string | null>(null);
  async function submit() {
    if (categories.isLoadingCategories || categories.isSavingCategories) return;
    const nextCategory = {
      ...(category ?? createCustomCategory(entryType, categories.customCategories.length + 1)),
      label: normalizeCustomCategoryLabel(label),
      iconName,
    };
    const editingSystem = category?.source === "system";
    const nextCategories = !category
      ? [...categories.customCategories, nextCategory]
      : editingSystem
        ? categories.customCategories
        : categories.customCategories.map((item) =>
            item.id === category.id ? nextCategory : item,
          );
    const systemCategories = baseCategories.map((item) => ({
      ...item,
      label: categories.systemCategoryLabelOverrides[item.id] ?? item.label,
    }));
    const validationError = editingSystem
      ? resolveCustomCategoryError(
          systemCategories.filter(
            (item) =>
              item.id !== category.id && !categories.hiddenSystemCategoryIds.includes(item.id),
          ),
          [...nextCategories, nextCategory],
        )
      : resolveCustomCategoryError(systemCategories, nextCategories);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    const saved = editingSystem
      ? await categories.saveSystemCategoryCustomizations({
          hiddenSystemCategoryIds: categories.hiddenSystemCategoryIds,
          systemCategoryLabelOverrides: {
            ...categories.systemCategoryLabelOverrides,
            [category.id]: nextCategory.label,
          },
          systemCategoryIconOverrides: {
            ...categories.systemCategoryIconOverrides,
            [category.id]: iconName,
          },
        })
      : await categories.saveCustomCategories(nextCategories);
    if (!saved) {
      setError(CategoryCustomizerCopy.saveError);
      return;
    }
    onSaved?.(nextCategory);
    onClose();
  }
  return (
    <CategoryCreateModal
      isOpen
      title={
        category
          ? CategoryContextMenuCopy.editModalTitle
          : entryType === "expense"
            ? Copy.addExpenseCategory
            : Copy.addIncomeCategory
      }
      actionLabel={category ? CategoryCustomizerCopy.saveAction : undefined}
      isBusy={categories.isLoadingCategories || categories.isSavingCategories}
      label={label}
      iconName={iconName}
      errorMessage={
        categories.isLoadingCategories ? CategoryCustomizerCopy.loadingCategories : error
      }
      onChangeLabel={(value) => {
        setLabel(value);
        setError(null);
      }}
      onChangeIcon={setIconName}
      onCancel={onClose}
      onSubmit={submit}
    />
  );
}
