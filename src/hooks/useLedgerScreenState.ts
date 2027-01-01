import { useTrackedTask } from "./useTrackedTask";
import { createLedgerEntryActions } from "./ledgerScreenState/ledgerEntryActions";
import { useLedgerDateSelection } from "./ledgerScreenState/useLedgerDateSelection";
import type { Session } from "@supabase/supabase-js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useWindowDimensions } from "react-native";

import type { MonthPage } from "../components/monthCalendarPager/monthCalendarPagerUtils";
import { type CalendarSummaryMode, CalendarSummaryModes } from "../constants/calendarSummary";
import type { SubscriptionTier } from "../constants/subscription";
import { CategoryFrequencyConfig } from "../constants/categorySelector";
import { AppTextScale, resolveTextScale } from "../constants/textLayout";
import { isLedgerBookEditableWithinPlanLimit } from "../lib/ledgerEditability";
import { fetchLedgerBreakdown } from "../lib/ledgerEntries";
import { logAppError } from "../lib/logAppError";
import type { InsightEntry } from "../types/ledger";
import { addMonths, startOfMonth, getMonthKey } from "../utils/calendar";
import { buildLedgerEntryListSignature } from "../utils/ledgerEntrySignature";
import { buildSelectedMonthSummaryRangeForMonth } from "../utils/calendarSummaryRange";
import {
  getChartMonthDataFromCache,
  getMonthPageFromCache,
  getMonthlyInsightsFromCache,
  getMonthlyLedgerFromCache,
} from "./ledgerScreenState/calendarMonthData";
import { getChartTrendPreloadMonths, hasCachedMonth } from "./ledgerScreenState/ledgerEntryCache";
import type { LedgerScreenState } from "./ledgerScreenState/types";
import { useActiveLedgerBook } from "./ledgerScreenState/useActiveLedgerBook";
import { useLedgerEntries } from "./ledgerScreenState/useLedgerEntries";
import { useLedgerJoinRequests } from "./ledgerScreenState/useLedgerJoinRequests";
import { useSelectedDateEntries } from "./ledgerScreenState/useSelectedDateEntries";
import { useLedgerBookTotalSummary } from "./useLedgerBookTotalSummary";

export type { LedgerScreenState } from "./ledgerScreenState/types";

type LedgerScreenStateOptions = {
  isChartVisible: boolean;
  calendarSummaryBaseDay?: number | null;
  calendarSummaryMode?: CalendarSummaryMode;
  onReadOnlyEditBlocked?: () => void;
  subscriptionTier: SubscriptionTier;
};

export function useLedgerScreenState(
  session: Session,
  {
    isChartVisible,
    calendarSummaryBaseDay = null,
    calendarSummaryMode = CalendarSummaryModes.monthly,
    onReadOnlyEditBlocked,
    subscriptionTier,
  }: LedgerScreenStateOptions,
): LedgerScreenState {
  const { fontScale } = useWindowDimensions();
  const calendarFontScale = resolveTextScale(fontScale, AppTextScale.compact);
  const actualToday = startOfMonth(new Date());
  const initialBootstrapMonth = useRef(actualToday).current;
  const [visibleMonth, setVisibleMonth] = useState(actualToday);
  const [visibleChartMonth, setVisibleChartMonth] = useState(actualToday);
  const [allChartEntries, setAllChartEntries] = useState<InsightEntry[] | null>(null);
  const [failedChartBookId, setFailedChartBookId] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const [loadedChartBookId, setLoadedChartBookId] = useState<string | null>(null);
  const [ledgerMutationRevision, setLedgerMutationRevision] = useState(0);
  const invalidateSummary = useCallback(() => setLedgerMutationRevision((value) => value + 1), []);
  const { taskCount: busyTaskCount, trackTask: trackBusyTask } = useTrackedTask();
  const {
    activeBook,
    activeBookError,
    accessibleBooks,
    createLedgerBook,
    deleteActiveLedgerBook,
    isLoadingBook,
    initialEntryBootstrap,
    joinSharedLedgerBookByCode,
    leaveSharedLedgerBook,
    previewSharedLedgerBookJoinByCode,
    refreshExpiredShareCode,
    removeSharedLedgerMember,
    renameActiveLedgerBook,
    refreshSharedLedgerBook,
    switchLedgerBook,
    transferSharedLedgerOwnership,
  } = useActiveLedgerBook(session.user.id, trackBusyTask, initialBootstrapMonth);
  const { selectedDate, handleSelectDate } = useLedgerDateSelection(setVisibleMonth);
  const isReadOnlyDueToPlanLimit =
    Boolean(activeBook) &&
    !isLedgerBookEditableWithinPlanLimit(subscriptionTier, accessibleBooks, activeBook?.id);
  const blockReadOnlyEditIfNeeded = () => {
    if (!isReadOnlyDueToPlanLimit) {
      return false;
    }

    onReadOnlyEditBlocked?.();
    return true;
  };
  const {
    approveLedgerJoinRequest,
    pendingJoinRequestCountsByBookId,
    pendingJoinRequests,
    rejectLedgerJoinRequest,
  } = useLedgerJoinRequests(activeBook, accessibleBooks, session.user.id, trackBusyTask);
  const entryData = useLedgerEntries(
    activeBook?.id ?? null,
    visibleMonth,
    initialEntryBootstrap,
    invalidateSummary,
  );
  const {
    entries,
    entriesError,
    entryCache,
    isLoadingEntries,
    isLoadingChartEntries,
    isRefreshing,
    preloadChartEntries,
    refreshLedger,
  } = entryData;
  const selectedDateSummaryEntries = useMemo(
    () => entries.filter((entry) => entry.date === selectedDate),
    [entries, selectedDate],
  );
  const selectedDateEntrySignature = useMemo(
    () => buildLedgerEntryListSignature(selectedDateSummaryEntries),
    [selectedDateSummaryEntries],
  );
  const selectedDateData = useSelectedDateEntries(
    activeBook?.id ?? null,
    selectedDate,
    selectedDateEntrySignature,
  );
  const {
    isLoadingSelectedDateEntries,
    refreshSelectedDateEntries,
    selectedEntries,
    selectedEntriesError,
  } = selectedDateData;
  const selectedMonthSummaryRange = useMemo(
    () =>
      calendarSummaryBaseDay
        ? buildSelectedMonthSummaryRangeForMonth(visibleMonth, calendarSummaryBaseDay)
        : null,
    [calendarSummaryBaseDay, visibleMonth],
  );
  const totalSummaryDateFrom =
    calendarSummaryMode === CalendarSummaryModes.selectedMonth
      ? (selectedMonthSummaryRange?.startDate ?? null)
      : null;
  const totalSummaryDateTo =
    calendarSummaryMode === CalendarSummaryModes.selectedMonth
      ? (selectedMonthSummaryRange?.endDate ?? null)
      : null;
  const isTotalSummaryEnabled =
    calendarSummaryMode === CalendarSummaryModes.all ||
    (calendarSummaryMode === CalendarSummaryModes.selectedMonth &&
      selectedMonthSummaryRange !== null);
  const { isLoadingTotalSummary, totalLedgerSummary } = useLedgerBookTotalSummary(
    activeBook?.id ?? null,
    isTotalSummaryEnabled,
    ledgerMutationRevision,
    totalSummaryDateFrom,
    totalSummaryDateTo,
  );

  const monthlyLedger = useMemo(
    () => getMonthlyLedgerFromCache(entryCache, visibleMonth),
    [entryCache, visibleMonth],
  );
  const monthlyInsights = useMemo(
    () => getMonthlyInsightsFromCache(entryCache, visibleMonth),
    [entryCache, visibleMonth],
  );
  const chartBookId =
    isChartVisible && calendarSummaryMode === CalendarSummaryModes.all ? activeBook?.id : null;
  const chartEntries = chartBookId && loadedChartBookId === chartBookId ? allChartEntries : null;
  const chartDataOptions = useMemo(
    () => ({
      allEntries: chartEntries ?? [],
      calendarSummaryBaseDay,
      calendarSummaryMode,
    }),
    [chartEntries, calendarSummaryBaseDay, calendarSummaryMode],
  );
  const previousMonthPage = useMemo<MonthPage>(
    () => getMonthPageFromCache(entryCache, addMonths(visibleMonth, -1), calendarFontScale),
    [calendarFontScale, entryCache, visibleMonth],
  );
  const currentMonthPage = useMemo<MonthPage>(
    () => getMonthPageFromCache(entryCache, visibleMonth, calendarFontScale),
    [calendarFontScale, entryCache, visibleMonth],
  );
  const nextMonthPage = useMemo<MonthPage>(
    () => getMonthPageFromCache(entryCache, addMonths(visibleMonth, 1), calendarFontScale),
    [calendarFontScale, entryCache, visibleMonth],
  );
  const currentChartMonth = useMemo(
    () => getChartMonthDataFromCache(entryCache, visibleChartMonth, chartDataOptions),
    [chartDataOptions, entryCache, visibleChartMonth],
  );
  const previousChartMonth = useMemo(
    () =>
      currentChartMonth.scope === "all"
        ? currentChartMonth
        : getChartMonthDataFromCache(
            entryCache,
            addMonths(visibleChartMonth, -1),
            chartDataOptions,
          ),
    [chartDataOptions, currentChartMonth, entryCache, visibleChartMonth],
  );
  const nextChartMonth = useMemo(
    () =>
      currentChartMonth.scope === "all"
        ? currentChartMonth
        : getChartMonthDataFromCache(entryCache, addMonths(visibleChartMonth, 1), chartDataOptions),
    [chartDataOptions, currentChartMonth, entryCache, visibleChartMonth],
  );
  const chartBaseDay =
    calendarSummaryMode === CalendarSummaryModes.selectedMonth ? calendarSummaryBaseDay : null;
  const chartMonths = useMemo(
    () => getChartTrendPreloadMonths(visibleChartMonth, chartBaseDay),
    [visibleChartMonth, chartBaseDay],
  );
  const preloadVisibleChartEntries = useCallback(
    () => preloadChartEntries(visibleChartMonth, chartBaseDay),
    [preloadChartEntries, visibleChartMonth, chartBaseDay],
  );

  useEffect(() => {
    setFailedChartBookId(null);
    if (!chartBookId) {
      setLoadedChartBookId(null);
      setAllChartEntries(null);
      return;
    }

    const controller = new AbortController();
    void fetchLedgerBreakdown(chartBookId, controller.signal)
      .then((nextEntries) => {
        if (controller.signal.aborted) return;
        setLoadedChartBookId(chartBookId);
        setAllChartEntries(nextEntries);
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        logAppError("LedgerScreenState", error, {
          activeBookId: chartBookId,
          step: "fetch_all_chart_entries",
        });
        setFailedChartBookId(chartBookId);
      });

    return () => controller.abort();
  }, [chartBookId, ledgerMutationRevision, retry]);

  const {
    handleSaveEntry,
    handleDeleteEntry,
    previewInstallmentPrepayment,
    prepayInstallmentEntry,
  } = createLedgerEntryActions({
    session,
    activeBook,
    entries,
    handleSelectDate,
    trackBusyTask,
    blockReadOnlyEditIfNeeded,
    entryData,
    selectedDateData,
    setLedgerMutationRevision,
  });

  const errorMessage = activeBookError ?? entriesError ?? selectedEntriesError;
  const handleRefreshLedger = async (invalidateCachedMonths = false) => {
    await Promise.all([refreshLedger(invalidateCachedMonths), refreshSelectedDateEntries()]);
  };

  return {
    activeBook,
    accessibleBooks,
    currentChartMonth,
    errorMessage,
    entries,
    isCategoryHistoryReady:
      hasCachedMonth(entryCache, visibleMonth) &&
      hasCachedMonth(
        entryCache,
        addMonths(visibleMonth, CategoryFrequencyConfig.previousMonthOffset),
      ),
    isBusy: busyTaskCount > 0,
    isLoading: isLoadingBook || isLoadingEntries,
    isLoadingChartEntries:
      isLoadingChartEntries ||
      (!!chartBookId && chartEntries === null && failedChartBookId !== chartBookId),
    chartLoadFailed: chartBookId
      ? failedChartBookId === chartBookId
      : entryData.failedChartKey === `${activeBook?.id}:${getMonthKey(visibleChartMonth)}`,
    hasChartSnapshot: chartBookId
      ? chartEntries !== null
      : chartMonths.every((month) => hasCachedMonth(entryCache, month)),
    retryChart: () => {
      if (chartBookId) setRetry((value) => value + 1);
      else void preloadVisibleChartEntries();
    },
    isLoadingSelectedDateEntries,
    isLoadingTotalSummary,
    isReadOnlyDueToPlanLimit,
    isRefreshing,
    joinSharedLedgerBookByCode,
    createLedgerBook,
    deleteActiveLedgerBook,
    leaveSharedLedgerBook,
    currentMonthPage,
    monthlyLedger,
    monthlyInsights,
    nextMonthPage,
    nextChartMonth,
    pendingJoinRequestCountsByBookId,
    pendingJoinRequests,
    previousMonthPage,
    previousChartMonth,
    preloadChartEntries: preloadVisibleChartEntries,
    previewSharedLedgerBookJoinByCode,
    refreshExpiredShareCode,
    approveLedgerJoinRequest,
    rejectLedgerJoinRequest,
    removeSharedLedgerMember,
    renameActiveLedgerBook,
    refreshLedger: handleRefreshLedger,
    refreshSharedLedgerBook,
    selectedDate,
    selectedEntries,
    selectedMonthSummaryDate: selectedMonthSummaryRange?.startDate ?? null,
    selectedMonthSummaryLabel: selectedMonthSummaryRange?.label ?? null,
    setVisibleMonth,
    setVisibleChartMonth,
    visibleChartMonth,
    switchLedgerBook,
    transferSharedLedgerOwnership,
    totalLedgerSummary,
    visibleMonth,
    handleDeleteEntry,
    handleSaveEntry,
    prepayInstallmentEntry,
    previewInstallmentPrepayment,
    handleSelectDate,
  };
}
