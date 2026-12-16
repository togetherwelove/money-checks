import { useMemo } from "react";
import { CATEGORY_OPTIONS } from "../constants/categories";
import type { CategoryDefinition } from "../types/category";
import { useCustomCategories } from "./useCustomCategories";
import { useVisibleCategories } from "./useVisibleCategories";

export function useLedgerCategories(bookId?: string | null): CategoryDefinition[] {
  const expenses = useVisibleCategories(
    CATEGORY_OPTIONS.expense,
    useCustomCategories("expense", bookId),
  );
  const income = useVisibleCategories(
    CATEGORY_OPTIONS.income,
    useCustomCategories("income", bookId),
  );
  return useMemo(() => [...expenses, ...income], [expenses, income]);
}
