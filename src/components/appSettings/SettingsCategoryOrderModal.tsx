import { useState } from "react";
import { CATEGORY_OPTIONS } from "../../constants/categories";
import { CategoryCustomizerCopy } from "../../constants/categoryCustomizer";
import { useCustomCategories } from "../../hooks/useCustomCategories";
import { useVisibleCategories } from "../../hooks/useVisibleCategories";
import type { CategoryDefinition } from "../../types/category";
import type { LedgerEntryType } from "../../types/ledger";
import { CategoryEditor } from "../categorySelector/CategoryEditor";
import { CategoryManageModal } from "../categorySelector/CategoryManageModal";
import { confirmCategoryDeletion } from "../categorySelector/confirmCategoryDeletion";

export function SettingsCategoryOrderModal({
  bookId,
  onClose,
}: {
  bookId: string;
  onClose: () => void;
}) {
  const [entryType, setEntryType] = useState<LedgerEntryType>("expense");
  const [editor, setEditor] = useState<{ category?: CategoryDefinition } | null>(null);
  const customization = useCustomCategories(entryType, bookId);
  const categories = useVisibleCategories(CATEGORY_OPTIONS[entryType], customization);

  return (
    <CategoryManageModal
      isOpen
      categories={categories}
      entryType={entryType}
      onChangeEntryType={setEntryType}
      onAdd={() => setEditor({})}
      onEdit={(category) => setEditor({ category })}
      onDelete={(category) =>
        confirmCategoryDeletion({
          category,
          bookId,
          customization,
          cancelLabel: CategoryCustomizerCopy.keepEditingAction,
        })
      }
      creationModal={
        editor ? (
          <CategoryEditor
            key={editor.category?.id ?? entryType}
            category={editor.category}
            categories={customization}
            entryType={entryType}
            onClose={() => setEditor(null)}
          />
        ) : null
      }
      isLoading={customization.isLoadingCategories}
      isBusy={customization.isSavingCategories}
      onClose={onClose}
      onChangeOrder={(nextCategories) =>
        customization.saveCategoryOrderIds(nextCategories.map((category) => category.id))
      }
    />
  );
}
