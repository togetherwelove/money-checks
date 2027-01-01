import { useHeaderHeight } from "@react-navigation/elements";
import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { AppFontSize } from "../constants/typography";
import { createThemeValue } from "../lib/appTheme";
import { tutorialTargets } from "../lib/tutorialTargets";
import { useAppTheme } from "../hooks/useAppTheme";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Pressable, StyleSheet, Text, View, type ViewInstance } from "react-native";

import type { HomeSheetScreen } from "../app/signedInNavigation";
import { AppBottomNavigation } from "../components/AppBottomNavigation";
import { AppBannerAd, BannerAdSlot } from "../components/AppBannerAd";
import { MonthCalendarPager } from "../components/MonthCalendarPager";
import { MonthlySummary } from "../components/MonthlySummary";
import { WeekdayHeader } from "../components/WeekdayHeader";
import { ScreenLoadingOverlay } from "../components/ScreenLoadingOverlay";
import { HomeAdaptiveLayout } from "../components/homeScreen/HomeAdaptiveLayout";
import { HomeTransactionList } from "../components/homeScreen/HomeTransactionList";
import { HomeYearButton } from "../components/homeScreen/HomeYearButton";
import {
  HomeYearCalendar,
  type HomeYearCalendarHandle,
} from "../components/homeScreen/HomeYearCalendar";
import type { MonthOffset } from "../components/monthCalendarPager/monthCalendarPagerTypes";
import type { CalendarSummaryMode } from "../constants/calendarSummary";
import { getAppColors } from "../constants/colors";
import type { EntryAppendAction } from "../constants/entryAppend";
import { HomeScreenUi } from "../constants/home";
import { AppLayout } from "../constants/layout";
import { formatMonthLabel, formatYearLabel } from "../constants/ledgerDisplay";
import { CompactTextProps } from "../constants/textLayout";
import { YearCalendarUi } from "../constants/yearCalendar";
import { BannerAdLayout, DisplayAdPlacement } from "../constants/ads";
import { cooldownPassed } from "../lib/operations/adRules";
import { AppNotices } from "../components/AppNotices";
import type { LedgerScreenState } from "../hooks/useLedgerScreenState";
import type { LedgerEntry } from "../types/ledger";
import type { LedgerEntryDeleteHandler } from "../types/ledgerEntryDeletion";
import type { InstallmentPrepaymentHandler } from "../types/installmentTransactions";
import { addDays, addMonths, getMonthKey, toIsoDate } from "../utils/calendar";
import { collectDailyExpenses } from "../utils/calendarHeatmap";
import { type CalendarHeatmapMode, CalendarHeatmapModes } from "../constants/calendarHeatmap";

import { resolveDisplayedSummary, type HomeSummaryState } from "../utils/homeSummary";

export type HomeScreenState = HomeSummaryState &
  Pick<
    LedgerScreenState,
    | "errorMessage"
    | "isLoadingSelectedDateEntries"
    | "isRefreshing"
    | "refreshLedger"
    | "isReadOnlyDueToPlanLimit"
    | "selectedDate"
    | "selectedEntries"
    | "visibleMonth"
    | "handleSelectDate"
    | "currentMonthPage"
    | "nextMonthPage"
    | "previousMonthPage"
    | "activeBook"
  >;

type HomeScreenProps = {
  navigationDisabled?: boolean;
  onOpenSheet: (screen: HomeSheetScreen) => void;
  onFooterHeightChange: (height: number) => void;
  setHeaderOptions: (options: NativeStackNavigationOptions) => void;
  calendarSummaryMode: CalendarSummaryMode;
  onDeleteSelectedEntry: LedgerEntryDeleteHandler;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditSelectedEntry: (entry: LedgerEntry) => void;
  calendarSummaryBaseDay?: number | null;
  onSelectSummaryMode?: (mode: CalendarSummaryMode, day?: number) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
  onSelectCalendarDate: (isoDate: string) => void;
  calendarHeatmapMode: CalendarHeatmapMode;
  showsBannerAd: boolean;
  bannerCooldownMs?: number;
  reservesBannerAdSpace?: boolean;
  state: HomeScreenState;
  clipboardSuggestion?: ReactNode;
  entryAppend?: EntryAppendAction;
};

export function HomeScreen({
  navigationDisabled = false,
  onOpenSheet,
  onFooterHeightChange,
  setHeaderOptions,
  calendarSummaryMode,
  onDeleteSelectedEntry,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditSelectedEntry,
  calendarSummaryBaseDay,
  onSelectSummaryMode,
  onPrepayInstallmentEntry,
  onSelectCalendarDate,
  calendarHeatmapMode,
  showsBannerAd,
  bannerCooldownMs,
  reservesBannerAdSpace: reserveAdSpace = showsBannerAd,
  state,
  clipboardSuggestion,
  entryAppend,
}: HomeScreenProps) {
  const styles = getStyles();
  const headerHeight = useHeaderHeight();
  const contentTop = headerHeight + AppLayout.screenTopPadding;
  useAppTheme();
  const [today, setToday] = useState(() => new Date());
  const todayIsoDate = toIsoDate(today);
  useEffect(() => {
    const nextMidnight = addDays(today, 1);
    const timer = setTimeout(() => setToday(new Date()), nextMidnight.getTime() - Date.now());
    return () => clearTimeout(timer);
  }, [today]);
  const {
    errorMessage,
    isLoadingSelectedDateEntries,
    isRefreshing,
    refreshLedger: onRefreshLedger,
    isReadOnlyDueToPlanLimit,
    selectedDate,
    selectedEntries,
    visibleMonth,
  } = state;

  const displayedSummary = resolveDisplayedSummary(state, calendarSummaryMode);
  const [yearOrigin, setYearOrigin] = useState<Date | null>(null);
  const yearCalendar = useRef<HomeYearCalendarHandle>(null);
  const selectedWeekRef = useRef<ViewInstance>(null);
  useLayoutEffect(() => {
    if (yearOrigin) {
      setHeaderOptions({
        headerLeft: undefined,
        unstable_headerLeftItems: undefined,
      });
      return;
    }
    const yearButton = (
      <HomeYearButton
        year={formatYearLabel(visibleMonth)}
        onPress={() => setYearOrigin(visibleMonth)}
      />
    );
    setHeaderOptions({
      scrollEdgeEffects: undefined,
      headerLeft: () => yearButton,
      unstable_headerLeftItems: () => [
        { type: "custom", element: yearButton, hidesSharedBackground: true },
      ],
    });
  }, [setHeaderOptions, visibleMonth, yearOrigin]);
  const { activeBook, previousMonthPage, currentMonthPage, nextMonthPage } = state;
  const isCalendarHeatmapEnabled = calendarHeatmapMode !== CalendarHeatmapModes.off;
  const yearHeatmap = useMemo(() => {
    if (!yearOrigin || !isCalendarHeatmapEnabled || !activeBook?.id) return null;
    const pages = [previousMonthPage, currentMonthPage, nextMonthPage];
    return {
      bookId: activeBook.id,
      preview: new Map(pages.map(({ key, summary }) => [key, collectDailyExpenses(summary.days)])),
    };
  }, [
    yearOrigin,
    isCalendarHeatmapEnabled,
    activeBook?.id,
    previousMonthPage,
    currentMonthPage,
    nextMonthPage,
  ]);
  // The native stack can only configure a mounted scroll view in the first child chain.
  const handleYearListLayout = useCallback(() => {
    setHeaderOptions({ scrollEdgeEffects: YearCalendarUi.scrollEdgeEffects });
  }, [setHeaderOptions]);
  const closeYear = useCallback(() => setYearOrigin(null), []);
  const selectMonth = useCallback(
    (month: Date) => {
      const key = getMonthKey(month);
      if (key === getMonthKey(visibleMonth)) return;
      state.handleSelectDate(todayIsoDate.startsWith(key) ? todayIsoDate : toIsoDate(month));
    },
    [state.handleSelectDate, todayIsoDate, visibleMonth],
  );
  const handleMoveMonth = useCallback(
    (monthOffset: MonthOffset) => {
      selectMonth(addMonths(visibleMonth, monthOffset));
    },
    [selectMonth, visibleMonth],
  );

  const reservesBannerAdSpace = useMemo(
    () => reserveAdSpace && cooldownPassed(DisplayAdPlacement.calendar, bannerCooldownMs),
    [reserveAdSpace, bannerCooldownMs],
  );
  const bannerAd = useMemo(
    () => (showsBannerAd && reservesBannerAdSpace ? <AppBannerAd variant="embedded" /> : null),
    [showsBannerAd, reservesBannerAdSpace],
  );

  return (
    <View style={[styles.screen, { paddingTop: contentTop }]}>
      {yearOrigin ? (
        <HomeYearCalendar
          ref={yearCalendar}
          headerHeight={headerHeight}
          onListLayout={handleYearListLayout}
          initialMonth={yearOrigin}
          heatmap={yearHeatmap}
          heatmapMode={calendarHeatmapMode}
          monthRef={tutorialTargets.calendar.ref}
          todayIsoDate={todayIsoDate}
          onSelectMonth={selectMonth}
          onClose={closeYear}
        />
      ) : null}
      <HomeAdaptiveLayout
        contentTop={contentTop}
        hidden={Boolean(yearOrigin)}
        clipboardSuggestion={clipboardSuggestion}
        reservesBannerAdSpace={reservesBannerAdSpace}
        selectedDate={selectedDate}
        selectedWeekRef={selectedWeekRef}
        calendar={
          <View>
            <Text
              {...CompactTextProps}
              accessibilityRole="header"
              numberOfLines={1}
              style={styles.monthTitle}
            >
              {formatMonthLabel(visibleMonth)}
            </Text>
            {errorMessage ? (
              <Pressable
                accessibilityRole="button"
                disabled={isRefreshing}
                onPress={() => {
                  if (isRefreshing) {
                    return;
                  }

                  void onRefreshLedger();
                }}
                style={({ pressed }) => [
                  styles.errorRetry,
                  pressed && !isRefreshing ? styles.errorRetryPressed : null,
                  isRefreshing ? styles.errorRetryDisabled : null,
                ]}
              >
                <Text style={styles.error}>{errorMessage}</Text>
                <Text style={styles.errorRetryLabel}>재시도</Text>
              </Pressable>
            ) : null}
            <View {...tutorialTargets.calendar} style={styles.calendarAdSection}>
              <WeekdayHeader />
              <MonthCalendarPager
                currentPage={state.currentMonthPage}
                heatmapMode={calendarHeatmapMode}
                isReadOnlyDueToPlanLimit={isReadOnlyDueToPlanLimit}
                nextPage={state.nextMonthPage}
                onMoveMonth={handleMoveMonth}
                onSelectDate={onSelectCalendarDate}
                previousPage={state.previousMonthPage}
                selectedDate={selectedDate}
                selectedWeekRef={selectedWeekRef}
              />
            </View>
            <View style={styles.summaryPanel}>
              <MonthlySummary
                {...displayedSummary}
                calendarSummaryMode={calendarSummaryMode}
                calendarSummaryBaseDay={calendarSummaryBaseDay}
                onSelectSummaryMode={onSelectSummaryMode}
              />
            </View>
            <AppNotices />
          </View>
        }
        transactionHeader={
          <BannerAdSlot style={[styles.adPanel, reservesBannerAdSpace && styles.reservedAdPanel]}>
            {bannerAd}
          </BannerAdSlot>
        }
        renderTransactions={(inlineSuggestion, topInset, bottomInset) => (
          <HomeTransactionList
            activeBookId={state.activeBook?.id ?? null}
            entries={selectedEntries}
            isLoading={isLoadingSelectedDateEntries}
            hasError={Boolean(errorMessage)}
            onRefresh={onRefreshLedger}
            selectedDate={selectedDate}
            onDeleteEntry={onDeleteSelectedEntry}
            onAddFrequentEntry={onAddFrequentEntry}
            onDuplicateEntry={onDuplicateEntry}
            onEditEntry={onEditSelectedEntry}
            onPrepayInstallmentEntry={onPrepayInstallmentEntry}
            inlineSuggestion={inlineSuggestion}
            topInset={topInset}
            bottomInset={bottomInset}
            entryHint={entryAppend?.hintLabel}
          />
        )}
      />
      {state.isLoading && !yearOrigin ? <ScreenLoadingOverlay /> : null}
      {!yearOrigin && !navigationDisabled && !state.isLoading && entryAppend?.firstEntryHint}
      <AppBottomNavigation
        activeScreen="calendar"
        entryAppend={yearOrigin ? undefined : entryAppend}
        disabled={navigationDisabled || state.isLoading}
        isTodaySelected={yearOrigin === null && selectedDate === todayIsoDate}
        onLayout={(event) => onFooterHeightChange(event.nativeEvent.layout.height)}
        onSelect={(screen) => {
          if (navigationDisabled || state.isLoading) return;
          if (screen !== "calendar") onOpenSheet(screen);
          else if (yearOrigin) yearCalendar.current?.scrollToToday();
          else onSelectCalendarDate(toIsoDate(new Date()));
        }}
      />
    </View>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
    },
    monthTitle: {
      paddingHorizontal: AppLayout.screenPadding,
      color: getAppColors().text,
      fontSize: HomeScreenUi.monthTitleFontSize,
      lineHeight: HomeScreenUi.monthTitleLineHeight,
      fontWeight: "700",
      fontVariant: ["tabular-nums"],
      includeFontPadding: false,
    },
    calendarAdSection: {
      gap: AppLayout.calendarGap,
    },
    adPanel: { flexShrink: 0 },
    reservedAdPanel: {
      height: BannerAdLayout.height,
      marginBottom: AppLayout.compactGap,
    },
    summaryPanel: {
      paddingVertical: AppLayout.compactGap,
    },
    error: {
      color: getAppColors().expense,
      fontSize: AppFontSize.caption,
    },
    errorRetry: {
      gap: 2,
      alignItems: "flex-start",
    },
    errorRetryPressed: {
      opacity: 0.7,
    },
    errorRetryDisabled: {
      opacity: 0.5,
    },
    errorRetryLabel: {
      color: getAppColors().primary,
      fontSize: AppFontSize.caption,
      fontWeight: "700",
    },
  }),
);
