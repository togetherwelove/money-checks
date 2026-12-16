import { useEffect, useMemo, useRef, useState } from "react";
import { CATEGORY_SHARED_REFRESH_DEBOUNCE_MS } from "../constants/categorySelector";
import {
  loadStoredCategoryCustomization,
  saveStoredCategoryCustomization,
} from "../lib/categoryCustomizationStorage";
import { CategorySaveSession } from "../lib/categorySaveSession";
import { mapStoredCustomCategories, toStoredCustomCategories } from "../lib/customCategories";
import {
  fetchLedgerBookCategoryCustomization,
  type LedgerBookCategoryCustomization,
  logLedgerBookCategorySyncError,
  replaceLedgerBookCustomCategories,
  replaceLedgerBookSystemCategoryCustomizations,
  subscribeToLedgerBookCategoryChanges,
} from "../lib/ledgerBookCategories";
import type { CategoryDefinition } from "../types/category";
import type { LedgerEntryType } from "../types/ledger";

type Categories = LedgerBookCategoryCustomization;
type SystemCategories = Omit<Categories, "categoryOrderIds" | "customCategories">;

export function useCustomCategories(type: LedgerEntryType, bookId?: string | null) {
  const storageScope = bookId ? `book.${bookId}` : null;
  const session = useMemo(() => new CategorySaveSession(), [storageScope, type]);
  const cached = useMemo(() => {
    const stored = loadStoredCategoryCustomization(type, storageScope);
    return {
      ...stored,
      customCategories: mapStoredCustomCategories(type, stored.customCategories),
    };
  }, [storageScope, type]);
  const [categories, setCategories] = useState<Categories>(cached);
  const latest = useRef<Categories>(cached);
  const [isLoadingCategories, setIsLoadingCategories] = useState(Boolean(bookId));
  const [isSavingCategories, setIsSavingCategories] = useState(false);
  const [reloadRevision, setReloadRevision] = useState(0);

  useEffect(() => {
    session.active = true;
    session.ready = !bookId;
    latest.current = cached;
    setCategories(cached);
    setIsLoadingCategories(Boolean(bookId));
    setIsSavingCategories(false);
    return () => {
      session.active = false;
    };
  }, [bookId, cached, session]);

  function publish(changes: Partial<Categories>) {
    try {
      const stored = changes.customCategories
        ? { ...changes, customCategories: toStoredCustomCategories(changes.customCategories) }
        : changes;
      saveStoredCategoryCustomization(type, stored, storageScope);
    } catch (error) {
      // A confirmed remote write remains valid if only the offline cache failed.
      if (!bookId) throw error;
      logLedgerBookCategorySyncError(error, { bookId, type, step: "cache_shared_categories" });
    }
    if (!session.active) return;
    latest.current = { ...latest.current, ...changes };
    setCategories(latest.current);
  }

  useEffect(() => {
    let isMounted = true;
    let sharedRefreshTimer: ReturnType<typeof setTimeout> | null = null;
    if (!bookId) return;

    const loadSharedCategories = async () => {
      if (session.pending > 0) return;
      const revision = session.revision;
      try {
        const nextCustomization = await fetchLedgerBookCategoryCustomization(bookId, type);
        if (!isMounted || !session.canApplyRead(revision)) {
          return;
        }

        publish(nextCustomization);
        session.ready = true;
        setIsLoadingCategories(false);
      } catch (error) {
        if (isMounted) setIsLoadingCategories(false);
        logLedgerBookCategorySyncError(error, {
          bookId,
          step: "load_shared_categories",
          type,
        });
      }
    };

    const clearSharedRefreshTimer = () => {
      if (!sharedRefreshTimer) {
        return;
      }

      clearTimeout(sharedRefreshTimer);
      sharedRefreshTimer = null;
    };

    const scheduleSharedCategoriesLoad = () => {
      clearSharedRefreshTimer();
      sharedRefreshTimer = setTimeout(() => {
        sharedRefreshTimer = null;
        void loadSharedCategories();
      }, CATEGORY_SHARED_REFRESH_DEBOUNCE_MS);
    };

    void loadSharedCategories();
    const unsubscribe = subscribeToLedgerBookCategoryChanges({
      bookId,
      entryType: type,
      onChange: scheduleSharedCategoriesLoad,
    });

    return () => {
      isMounted = false;
      clearSharedRefreshTimer();
      unsubscribe();
    };
  }, [bookId, storageScope, type, session, reloadRevision]);

  async function save(
    step: string,
    write: (current: Categories) => Promise<Partial<Categories>>,
    queue = false,
  ): Promise<boolean> {
    if (!session.active || (!queue && session.pending > 0)) return false;
    if (!session.ready) {
      setIsLoadingCategories(true);
      setReloadRevision((revision) => revision + 1);
      return false;
    }
    setIsSavingCategories(true);
    try {
      return await session.write(async () => {
        if (!session.active) return false;
        const changes = await write(latest.current);
        publish(changes);
        return session.active;
      });
    } catch (error) {
      logLedgerBookCategorySyncError(error, { bookId, type, step });
      return false;
    } finally {
      if (session.active && session.pending === 0) setIsSavingCategories(false);
    }
  }

  function saveSystemCategoryCustomizations(changes: Partial<SystemCategories>) {
    return save("save_shared_system_category_customizations", async (current) => {
      if (bookId) {
        await replaceLedgerBookSystemCategoryCustomizations(bookId, type, {
          ...current,
          ...changes,
        });
      }
      return changes;
    });
  }

  return {
    ...categories,
    isLoadingCategories,
    isSavingCategories,
    saveSystemCategoryCustomizations,
    saveHiddenSystemCategoryIds: (hiddenSystemCategoryIds: string[]) =>
      saveSystemCategoryCustomizations({ hiddenSystemCategoryIds }),
    saveCustomCategories: (customCategories: CategoryDefinition[]) =>
      save("save_shared_custom_categories", async (current) => {
        if (bookId) {
          await replaceLedgerBookCustomCategories(
            bookId,
            type,
            toStoredCustomCategories(customCategories),
            current.categoryOrderIds,
          );
        }
        return { customCategories };
      }),
    saveCategoryOrderIds: (categoryOrderIds: string[]) =>
      save(
        "save_shared_category_order",
        async (current) => {
          if (bookId) {
            await replaceLedgerBookCustomCategories(
              bookId,
              type,
              toStoredCustomCategories(current.customCategories),
              categoryOrderIds,
            );
            await replaceLedgerBookSystemCategoryCustomizations(bookId, type, {
              ...current,
              categoryOrderIds,
            });
          }
          return { categoryOrderIds };
        },
        true,
      ),
  };
}
