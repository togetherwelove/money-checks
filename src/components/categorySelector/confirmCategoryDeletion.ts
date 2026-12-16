import { Alert } from "react-native";
import { AssetLinkConfig } from "../../constants/assetLink";
import {
  CategoryContextMenuCopy,
  CategoryCustomizerCopy,
} from "../../constants/categoryCustomizer";
import type { useCustomCategories } from "../../hooks/useCustomCategories";
import { hasLedgerBookLoans } from "../../lib/ledgerBookCategories";
import type { CategoryDefinition } from "../../types/category";

type Options = {
  bookId: string | null;
  category: CategoryDefinition;
  customization: ReturnType<typeof useCustomCategories>;
  onDeleted?: () => void;
  cancelLabel?: string;
};

export async function confirmCategoryDeletion({
  bookId,
  category,
  customization,
  onDeleted,
  cancelLabel = CategoryCustomizerCopy.cancelAction,
}: Options) {
  async function canDelete() {
    if (category.id !== AssetLinkConfig.loanCategoryId || !bookId) return true;
    try {
      if (!(await hasLedgerBookLoans(bookId))) return true;
      Alert.alert(
        CategoryContextMenuCopy.deleteConfirmTitle,
        CategoryContextMenuCopy.loanDeleteBlocked,
      );
    } catch {
      Alert.alert(CategoryCustomizerCopy.saveError);
    }
    return false;
  }

  async function remove() {
    // A loan may have been added while the confirmation was open.
    if (!(await canDelete())) return;
    if (category.source === "system") {
      const hidden = customization.hiddenSystemCategoryIds;
      if (
        !hidden.includes(category.id) &&
        !(await customization.saveHiddenSystemCategoryIds([...hidden, category.id]))
      ) {
        Alert.alert(CategoryCustomizerCopy.saveError);
        return;
      }
    } else {
      const next = customization.customCategories.filter((item) => item.id !== category.id);
      if (!(await customization.saveCustomCategories(next))) {
        Alert.alert(CategoryCustomizerCopy.saveError);
        return;
      }
    }
    onDeleted?.();
  }

  if (!(await canDelete())) return;
  Alert.alert(
    CategoryContextMenuCopy.deleteConfirmTitle,
    CategoryContextMenuCopy.deleteConfirmMessage,
    [
      { text: cancelLabel, style: "cancel" },
      { text: CategoryCustomizerCopy.deleteAction, style: "destructive", onPress: remove },
    ],
  );
}
