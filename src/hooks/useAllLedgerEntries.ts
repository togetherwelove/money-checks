import { useFilteredLedgerTotals } from "./useFilteredLedgerTotals";
import { type FilteredLedgerQuery, filteredLedgerQueryKey } from "../lib/filteredLedgerTotals";
import { useCallback, useEffect, useRef, useState } from "react";

import { LedgerQueryConfig, LedgerRealtimeConfig } from "../constants/ledgerQueries";
import { AppMessages } from "../constants/messages";
import { type LedgerEntriesPageCursor, fetchLedgerEntriesPage } from "../lib/ledgerEntries";
import { subscribeToLedgerEntryChanges } from "../lib/ledgerEntryRealtime";
import { logAppError } from "../lib/logAppError";
import type { LedgerEntry } from "../types/ledger";

const EMPTY_ENTRIES: LedgerEntry[] = [];

export function useAllLedgerEntries(query: FilteredLedgerQuery) {
  const { activeBookId, selectedCategoryIds, searchQuery, dateRange, entryTypeFilter, memberKeys } =
    query;
  const queryKey = filteredLedgerQueryKey(query);
  const [summaryRevision, setSummaryRevision] = useState(0);
  const summary = useFilteredLedgerTotals(query, summaryRevision);
  const [entries, setEntries] = useState<LedgerEntry[]>(EMPTY_ENTRIES);
  const [failedPage, setFailedPage] = useState<"first" | "next" | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(Boolean(activeBookId));
  const [nextCursor, setNextCursor] = useState<LedgerEntriesPageCursor | null>(null);
  const queryRevisionRef = useRef(0);
  const loadedEntries = useRef<LedgerEntry[]>(EMPTY_ENTRIES);
  const loadingMoreRef = useRef(false);
  const requestController = useRef<AbortController | null>(null);
  const entriesBookRef = useRef(queryKey);

  const loadFirstPage = useCallback(async () => {
    loadingMoreRef.current = false;
    requestController.current?.abort();
    const controller = new AbortController();
    requestController.current = controller;
    const queryRevision = queryRevisionRef.current + 1;
    queryRevisionRef.current = queryRevision;
    if (entriesBookRef.current !== queryKey) {
      entriesBookRef.current = queryKey;
      loadedEntries.current = EMPTY_ENTRIES;
      setEntries(EMPTY_ENTRIES);
      setHasMore(false);
      setNextCursor(null);
    }

    if (!activeBookId) {
      setEntries(EMPTY_ENTRIES);
      setFailedPage(null);
      setHasMore(false);
      setIsLoadingMore(false);
      setIsRefreshing(false);
      setNextCursor(null);
      return;
    }

    setFailedPage(null);
    setIsLoadingMore(false);
    setIsRefreshing(true);

    try {
      const {
        entries: nextEntries,
        hasMore: nextHasMore,
        nextCursor: firstPageNextCursor,
      } = await fetchLedgerEntriesPage(activeBookId, {
        ascending: false,
        categoryIds: selectedCategoryIds,
        memberKeys,
        limit: Math.max(LedgerQueryConfig.allEntriesPageSize, loadedEntries.current.length),
        previousEntries: loadedEntries.current,
        signal: controller.signal,
        searchQuery,
        dateFrom: dateRange?.startDate,
        dateTo: dateRange?.endDate,
        entryType: entryTypeFilter === "all" ? undefined : entryTypeFilter,
      });
      if (queryRevisionRef.current !== queryRevision) {
        return;
      }
      loadedEntries.current = nextEntries;
      setEntries(nextEntries);
      setHasMore(nextHasMore);
      setNextCursor(firstPageNextCursor);
    } catch (error) {
      if (queryRevisionRef.current !== queryRevision) {
        return;
      }
      logAppError("AllEntriesScreen", error, {
        activeBookId,
        step: "load_all_ledger_entries_first_page",
      });
      setFailedPage("first");
    } finally {
      if (queryRevisionRef.current === queryRevision) {
        setIsRefreshing(false);
      }
    }
  }, [
    activeBookId,
    searchQuery,
    selectedCategoryIds,
    dateRange,
    entryTypeFilter,
    memberKeys,
    queryKey,
  ]);

  // Changes to the query already refresh totals through useFilteredLedgerTotals.
  const refreshEntries = useCallback(() => {
    setSummaryRevision((current) => current + 1);
    return loadFirstPage();
  }, [loadFirstPage]);
  const refreshRef = useRef(refreshEntries);

  useEffect(() => {
    refreshRef.current = refreshEntries;
    void loadFirstPage();
    return () => {
      queryRevisionRef.current += 1;
      requestController.current?.abort();
    };
  }, [loadFirstPage, refreshEntries]);

  useEffect(() => {
    if (!activeBookId) {
      return;
    }

    let refreshTimer: ReturnType<typeof setTimeout> | null = null;
    const cancelRealtimeRefresh = () => {
      if (refreshTimer !== null) clearTimeout(refreshTimer);
      refreshTimer = null;
    };
    const scheduleRealtimeRefresh = () => {
      cancelRealtimeRefresh();
      const revision = queryRevisionRef.current;
      refreshTimer = setTimeout(() => {
        refreshTimer = null;
        if (revision === queryRevisionRef.current) void refreshRef.current();
      }, LedgerQueryConfig.realtimeRefreshDelayMs);
    };

    const unsubscribe = subscribeToLedgerEntryChanges({
      bookId: activeBookId,
      channelScope: LedgerRealtimeConfig.allEntriesChannelScope,
      onChange: scheduleRealtimeRefresh,
      onPause: cancelRealtimeRefresh,
      onResync: scheduleRealtimeRefresh,
    });

    return () => {
      cancelRealtimeRefresh();
      unsubscribe();
    };
  }, [activeBookId]);

  const loadMoreEntries = useCallback(async () => {
    if (!activeBookId || loadingMoreRef.current || isLoadingMore || isRefreshing || !hasMore) {
      return;
    }

    loadingMoreRef.current = true;
    setIsLoadingMore(true);
    setFailedPage(null);
    const queryRevision = queryRevisionRef.current;

    try {
      const {
        entries: nextEntries,
        hasMore: nextHasMore,
        nextCursor: loadedPageNextCursor,
      } = await fetchLedgerEntriesPage(activeBookId, {
        ascending: false,
        categoryIds: selectedCategoryIds,
        memberKeys,
        cursor: nextCursor,
        limit: LedgerQueryConfig.allEntriesPageSize,
        signal: requestController.current?.signal,
        searchQuery,
        dateFrom: dateRange?.startDate,
        dateTo: dateRange?.endDate,
        entryType: entryTypeFilter === "all" ? undefined : entryTypeFilter,
      });
      if (queryRevisionRef.current !== queryRevision) {
        return;
      }
      const ids = new Set(loadedEntries.current.map((entry) => entry.id));
      loadedEntries.current = [
        ...loadedEntries.current,
        ...nextEntries.filter((entry) => !ids.has(entry.id)),
      ];
      setEntries(loadedEntries.current);
      setHasMore(nextHasMore);
      setNextCursor(loadedPageNextCursor);
    } catch (error) {
      if (queryRevisionRef.current !== queryRevision) {
        return;
      }
      logAppError("AllEntriesScreen", error, {
        activeBookId,
        cursor: nextCursor,
        step: "load_all_ledger_entries_more",
      });
      setFailedPage("next");
    } finally {
      if (queryRevisionRef.current === queryRevision) {
        loadingMoreRef.current = false;
        setIsLoadingMore(false);
      }
    }
  }, [
    activeBookId,
    hasMore,
    isLoadingMore,
    isRefreshing,
    nextCursor,
    dateRange,
    entryTypeFilter,
    memberKeys,
    searchQuery,
    selectedCategoryIds,
  ]);

  const visibleFailure = entriesBookRef.current === queryKey ? failedPage : null;
  return {
    summary,
    entries: entriesBookRef.current === queryKey ? entries : EMPTY_ENTRIES,
    errorMessage: visibleFailure ? AppMessages.ledgerError : null,
    isLoadMoreError: visibleFailure === "next",
    hasMore,
    isLoadingMore,
    isRefreshing: Boolean(activeBookId) && (entriesBookRef.current !== queryKey || isRefreshing),
    loadMoreEntries,
    refreshEntries,
    removeEntriesFromFeed: (entryIds: readonly string[]) => {
      setSummaryRevision((current) => current + 1);
      const deletedEntryIds = new Set(entryIds);
      loadedEntries.current = loadedEntries.current.filter(
        (entry) => !deletedEntryIds.has(entry.id),
      );
      setEntries(loadedEntries.current);
    },
  };
}
