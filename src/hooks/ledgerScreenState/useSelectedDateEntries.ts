import { useCallback, useEffect, useRef, useState } from "react";

import { AppMessages } from "../../constants/messages";
import { fetchLedgerEntries } from "../../lib/ledgerEntries";
import { logAppError } from "../../lib/logAppError";
import { createPerformanceTrace } from "../../lib/performanceTrace";
import type { LedgerEntry } from "../../types/ledger";
import { LedgerQueryConfig } from "../../constants/ledgerQueries";

type SelectedDateEntriesState = {
  isLoadingSelectedDateEntries: boolean;
  removeSelectedDateEntries: (entryIds: readonly string[]) => void;
  refreshSelectedDateEntries: () => Promise<void>;
  selectedEntries: LedgerEntry[];
  selectedEntriesError: string | null;
};

type CachedDay = { signature: string; entries: LedgerEntry[] };
type DateCache = { bookId: string | null; days: Map<string, CachedDay> };
const emptyEntries: LedgerEntry[] = [];

export function useSelectedDateEntries(
  activeBookId: string | null,
  selectedDate: string,
  selectedDateEntrySignature: string,
): SelectedDateEntriesState {
  const [cache, setCache] = useState<DateCache>(() => ({ bookId: activeBookId, days: new Map() }));
  const [isLoadingSelectedDateEntries, setIsLoadingSelectedDateEntries] = useState(false);
  const [selectedEntriesError, setSelectedEntriesError] = useState<string | null>(null);
  const pending = useRef<AbortController | null>(null);
  const cached = cache.bookId === activeBookId ? cache.days.get(selectedDate) : undefined;
  const hasCachedDay = cached !== undefined;
  const needsDetails = Boolean(
    activeBookId && selectedDateEntrySignature && cached?.signature !== selectedDateEntrySignature,
  );

  const loadDay = useCallback(
    async (refresh: boolean) => {
      if (!activeBookId) return;
      pending.current?.abort();
      const controller = new AbortController();
      pending.current = controller;
      setIsLoadingSelectedDateEntries(refresh || !hasCachedDay);
      setSelectedEntriesError(null);
      const step = refresh ? "refresh_selected_date_entries" : "load_selected_date_entries";
      try {
        const trace = createPerformanceTrace("SelectedDateEntries", {
          activeBookId,
          selectedDate,
          step,
        });
        const entries = await fetchLedgerEntries(activeBookId, selectedDate, selectedDate, {
          orderBy: "created_at",
          ascending: true,
          signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        trace(refresh ? "refreshed_selected_date_entries" : "loaded_selected_date_entries", {
          entryCount: entries.length,
        });
        setCache((current) => {
          const days = new Map(current.bookId === activeBookId ? current.days : undefined);
          days.delete(selectedDate);
          // Detail reads can be newer than the calendar. Only a new summary should trigger another read.
          days.set(selectedDate, { entries, signature: selectedDateEntrySignature });
          if (days.size > LedgerQueryConfig.selectedDateCacheSize) {
            const oldest = days.keys().next().value;
            if (oldest !== undefined) days.delete(oldest);
          }
          return { bookId: activeBookId, days };
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        logAppError("SelectedDateEntries", error, { activeBookId, selectedDate, step });
        setSelectedEntriesError(AppMessages.ledgerError);
      } finally {
        if (pending.current === controller) {
          pending.current = null;
          setIsLoadingSelectedDateEntries(false);
        }
      }
    },
    [activeBookId, hasCachedDay, selectedDate, selectedDateEntrySignature],
  );

  useEffect(() => {
    if (cache.bookId !== activeBookId) {
      setCache({ bookId: activeBookId, days: new Map() });
      setIsLoadingSelectedDateEntries(false);
      setSelectedEntriesError(null);
      return;
    }
    if (needsDetails) {
      void loadDay(false);
    } else {
      setIsLoadingSelectedDateEntries(false);
      setSelectedEntriesError(null);
      if (!selectedDateEntrySignature && cached?.signature) {
        setCache((current) => {
          const days = new Map(current.days);
          days.delete(selectedDate);
          return { ...current, days };
        });
      }
    }
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [
    activeBookId,
    cache.bookId,
    cached?.signature,
    loadDay,
    needsDetails,
    selectedDate,
    selectedDateEntrySignature,
  ]);

  const removeSelectedDateEntries = useCallback(
    (entryIds: readonly string[]) => {
      if (!entryIds.length) return;
      const removed = new Set(entryIds);
      setCache((current) => {
        const day = current.days.get(selectedDate);
        if (!day || current.bookId !== activeBookId) return current;
        const entries = day.entries.filter((entry) => !removed.has(entry.id));
        if (entries.length === day.entries.length) return current;
        const days = new Map(current.days);
        days.set(selectedDate, { ...day, entries });
        return { ...current, days };
      });
    },
    [activeBookId, selectedDate],
  );

  return {
    isLoadingSelectedDateEntries:
      isLoadingSelectedDateEntries ||
      (needsDetails && !cached?.entries.length && !selectedEntriesError),
    removeSelectedDateEntries,
    refreshSelectedDateEntries: () => loadDay(true),
    selectedEntries: cached?.entries ?? emptyEntries,
    selectedEntriesError,
  };
}
