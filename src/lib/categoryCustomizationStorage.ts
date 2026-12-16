import { CATEGORY_CUSTOMIZATION_STORAGE_KEY } from "../constants/categoryCustomizer";
import type { StoredCustomCategory } from "../types/category";
import type { LedgerEntryType } from "../types/ledger";
import { appStorage } from "./appStorage";
import type { LedgerBookCategoryCustomization } from "./ledgerBookCategories";

type StoredCategories = Omit<LedgerBookCategoryCustomization, "customCategories"> & {
  customCategories: StoredCustomCategory[];
};
type StoredBook = Partial<Record<LedgerEntryType, StoredCategories>>;

function readBook(key: string): StoredBook {
  const value = appStorage.getItem(key);
  if (!value) return {};
  try {
    return JSON.parse(value) ?? {};
  } catch {
    return {};
  }
}

function categoriesFor(book: StoredBook, type: LedgerEntryType): StoredCategories {
  const stored = book[type];
  return {
    categoryOrderIds: stored?.categoryOrderIds ?? [],
    customCategories: stored?.customCategories ?? [],
    hiddenSystemCategoryIds: stored?.hiddenSystemCategoryIds ?? [],
    systemCategoryIconOverrides: stored?.systemCategoryIconOverrides ?? {},
    systemCategoryLabelOverrides: stored?.systemCategoryLabelOverrides ?? {},
  };
}

export function loadStoredCategoryCustomization(type: LedgerEntryType, scope?: string | null) {
  return categoriesFor(readBook(resolveCategoryCustomizationStorageKey(scope)), type);
}

export function saveStoredCategoryCustomization(
  type: LedgerEntryType,
  changes: Partial<StoredCategories>,
  scope?: string | null,
) {
  const key = resolveCategoryCustomizationStorageKey(scope);
  const book = readBook(key);
  book[type] = { ...categoriesFor(book, type), ...changes };
  appStorage.setItem(key, JSON.stringify(book));
}

function resolveCategoryCustomizationStorageKey(storageScope?: string | null): string {
  return storageScope
    ? `${CATEGORY_CUSTOMIZATION_STORAGE_KEY}.${storageScope}`
    : CATEGORY_CUSTOMIZATION_STORAGE_KEY;
}
