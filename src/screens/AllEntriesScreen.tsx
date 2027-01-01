import { AppFontSize } from "../constants/typography";
import type { AllEntriesDateRange, ReportCategoryFilter } from "../constants/allEntries";
import { AllEntriesTotals } from "../components/allEntries/AllEntriesTotals";
import { createThemeValue } from "../lib/appTheme";
import { useAppTheme } from "../hooks/useAppTheme";
import { useNativeAdCache } from "../hooks/useNativeAdCache";
import { NativeAdCacheConfig } from "../constants/nativeAdCache";
import { type ReactNode, useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { AppNativeAdCard } from "../components/AppNativeAdCard";
import { AppFooterContentInset } from "../components/AppFooterContentInset";
import {
  AllEntriesActiveFilters,
  AllEntriesFilterBar,
} from "../components/allEntries/AllEntriesFilterBar";
import { countAllEntriesFilters } from "../lib/allEntriesFilters";
import { AllEntriesFilterSheet } from "../components/allEntries/AllEntriesFilterSheet";
import { showLedgerEntryDeleteAlert } from "../components/ledgerEntryDeleteAlert";
import { LedgerEntryEmptyState } from "../components/LedgerEntryEmptyState";
import { LedgerEntryListItem } from "../components/LedgerEntryListItem";
import {
  type AllEntriesEntryTypeFilter,
  AllEntriesEntryTypeFilters,
  AllEntriesFilterCopy,
} from "../constants/allEntries";
import { getAppColors } from "../constants/colors";
import { scrollEdgeFade } from "../constants/headerActions";
import { RefreshableScrollBehavior, EntryListScrollUi } from "../constants/scroll";
import { AppLayout } from "../constants/layout";
import { ResponsiveLayout } from "../constants/responsiveLayout";
import { useAllLedgerEntries } from "../hooks/useAllLedgerEntries";
import { useAllEntriesMembers } from "../hooks/useAllEntriesMembers";
import { usePullToRefresh } from "../hooks/usePullToRefresh";
import { useLedgerCategories } from "../hooks/useLedgerCategories";
import { useLedgerCategoryIconMap } from "../hooks/useLedgerCategoryIconMap";
import { type AllEntriesFeedItem, buildAllEntriesFeedItems } from "../lib/allEntriesFeedItems";
import type { LedgerEntry } from "../types/ledger";
import {
  LedgerEntryDeleteScopes,
  type LedgerEntryDeleteHandler,
  type LedgerEntryDeleteScope,
} from "../types/ledgerEntryDeletion";
import type { LedgerBook } from "../types/ledgerBook";
import type { LedgerBookMember } from "../types/ledgerBookMember";
import type { InstallmentPrepaymentHandler } from "../types/installmentTransactions";

type AllEntriesScreenProps = {
  activeBook: LedgerBook | null;
  bookMembers?: readonly LedgerBookMember[];
  currentUserId: string;
  clipboardSuggestion?: ReactNode;
  onCloseSearch?: () => void;
  onDeleteEntry: LedgerEntryDeleteHandler;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
  screenTitle: ReactNode;
  showsNativeAds: boolean;
  nativeAdInterval?: number;
  reportCategoryFilter?: ReportCategoryFilter;
};

export function AllEntriesScreen({
  activeBook,
  bookMembers,
  currentUserId,
  clipboardSuggestion,
  onCloseSearch,
  onDeleteEntry,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditEntry,
  onPrepayInstallmentEntry,
  screenTitle,
  showsNativeAds,
  nativeAdInterval,
  reportCategoryFilter,
}: AllEntriesScreenProps) {
  const styles = getStyles();
  useAppTheme();
  const listRef = useRef<FlatList<AllEntriesFeedItem>>(null);
  const [compactHeight, setCompactHeight] = useState(false);
  const [searchHeight, setSearchHeight] = useState(0);
  // Keep the first row in place while extending the scroll view behind the search controls.
  const overlap = onCloseSearch ? searchHeight : 0;
  const nativeAdCache = useNativeAdCache(showsNativeAds);
  const activeBookId = activeBook?.id ?? null;
  const initialFilter =
    reportCategoryFilter?.bookId === activeBookId ? reportCategoryFilter : undefined;
  const [dateRange, setDateRange] = useState<AllEntriesDateRange | null>(
    initialFilter?.dateRange ?? null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [entryTypeFilter, setEntryTypeFilter] = useState<AllEntriesEntryTypeFilter>(
    initialFilter?.entryType ?? AllEntriesEntryTypeFilters.all,
  );
  const [isFilterSheetOpen, setIsFilterSheetOpen] = useState(false);
  const [memberKeys, setMemberKeys] = useState<readonly string[]>(
    () => initialFilter?.members?.map((member) => member.key) ?? [],
  );
  const memberOptions = useAllEntriesMembers(
    activeBookId,
    currentUserId,
    isFilterSheetOpen,
    initialFilter?.members,
    memberKeys,
    bookMembers,
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
    () => initialFilter?.categories.map((category) => category.id) ?? [],
  );
  const deferredSearchQuery = useDeferredValue(searchQuery.trim());
  const categories = useLedgerCategories(activeBookId);
  const categoryIconByKey = useLedgerCategoryIconMap(activeBookId);
  const queryCategoryIds = useMemo(() => [...new Set(selectedCategoryIds)], [selectedCategoryIds]);
  const categoryLabelById = useMemo(() => {
    const labels = new Map<string, string>();
    for (const { id, label } of initialFilter?.categories ?? []) labels.set(id, label);
    for (const { id, label } of categories) labels.set(id, label);
    return labels;
  }, [categories, initialFilter?.categories]);
  useEffect(() => {
    setDateRange(initialFilter?.dateRange ?? null);
    setSearchQuery("");
    setEntryTypeFilter(initialFilter?.entryType ?? AllEntriesEntryTypeFilters.all);
    setIsFilterSheetOpen(false);
    setMemberKeys(initialFilter?.members?.map((member) => member.key) ?? []);
    setSelectedCategoryIds(initialFilter?.categories.map((category) => category.id) ?? []);
  }, [activeBookId, initialFilter]);
  const {
    entries,
    summary,
    errorMessage,
    hasMore,
    isLoadMoreError,
    isLoadingMore,
    isRefreshing,
    loadMoreEntries,
    refreshEntries,
    removeEntriesFromFeed,
  } = useAllLedgerEntries({
    activeBookId,
    selectedCategoryIds: queryCategoryIds,
    memberKeys,
    searchQuery: deferredSearchQuery,
    dateRange,
    entryTypeFilter,
  });
  const filterCount = countAllEntriesFilters(
    entryTypeFilter,
    selectedCategoryIds,
    dateRange,
    memberKeys,
  );
  const hasAppliedFilters = deferredSearchQuery.length > 0 || filterCount > 0;
  // This callback changes with the book and query, clearing any previous pull indicator.
  const { isPullRefreshing, onPullRefresh } = usePullToRefresh(refreshEntries, refreshEntries);
  useEffect(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
  }, [deferredSearchQuery, dateRange, entryTypeFilter, memberKeys, queryCategoryIds]);
  const feedItems = useMemo(() => {
    if (showsNativeAds) {
      return buildAllEntriesFeedItems(entries, nativeAdInterval);
    }

    return entries.map((entry) => ({
      entry,
      key: entry.id,
      type: "entry" as const,
    }));
  }, [entries, showsNativeAds, nativeAdInterval]);

  const contentStyle = entries.length === 0 ? styles.emptyContent : styles.listContent;
  const retryDisabled = isRefreshing || isLoadingMore;
  const scrollTotals =
    Boolean(onCloseSearch) || compactHeight || (summary?.totals?.length ?? 0) > 1;
  const activeFilters =
    filterCount > 0 || memberOptions.shortcuts ? (
      <AllEntriesActiveFilters
        quickMembers={memberOptions.shortcuts}
        onSelectMember={(key) => setMemberKeys(key ? [key] : [])}
        dateRange={dateRange}
        onRemoveDateRange={() => setDateRange(null)}
        categoryLabelById={categoryLabelById}
        selectedCategoryIds={selectedCategoryIds}
        onRemoveCategory={(id) =>
          setSelectedCategoryIds((ids) => ids.filter((item) => item !== id))
        }
        members={memberOptions.members}
        memberKeys={memberKeys}
        onRemoveMember={(key) => setMemberKeys((keys) => keys.filter((id) => id !== key))}
        entryTypeFilter={entryTypeFilter}
        onRemoveEntryType={() => setEntryTypeFilter(AllEntriesEntryTypeFilters.all)}
      />
    ) : null;
  const totals =
    hasAppliedFilters || searchQuery.trim() ? (
      <AllEntriesTotals
        summary={summary}
        type={entryTypeFilter}
        onReset={() => {
          setDateRange(null);
          setSearchQuery("");
          setEntryTypeFilter(AllEntriesEntryTypeFilters.all);
          setMemberKeys([]);
          setSelectedCategoryIds([]);
        }}
      />
    ) : null;
  const retry = errorMessage ? (
    <View style={styles.controls}>
      <Pressable
        accessibilityRole="button"
        disabled={retryDisabled}
        onPress={() => {
          if (retryDisabled) return;
          void (isLoadMoreError ? loadMoreEntries() : refreshEntries());
        }}
        style={({ pressed }) => [
          styles.errorRetry,
          pressed && !retryDisabled ? styles.errorRetryPressed : null,
          retryDisabled ? styles.errorRetryDisabled : null,
        ]}
      >
        <Text style={styles.error}>
          {isLoadMoreError ? AllEntriesFilterCopy.loadMoreError : errorMessage}
        </Text>
        <Text style={styles.errorRetryLabel}>{AllEntriesFilterCopy.retryLabel}</Text>
      </Pressable>
    </View>
  ) : null;

  return (
    <SafeAreaView
      edges={onCloseSearch ? ["top"] : []}
      style={styles.screen}
      onLayout={({ nativeEvent: { layout } }) => {
        setCompactHeight(layout.height > 0 && layout.height <= ResponsiveLayout.compactHeight);
      }}
    >
      <View
        pointerEvents="box-none"
        onLayout={
          onCloseSearch
            ? ({ nativeEvent }) => setSearchHeight(nativeEvent.layout.height)
            : undefined
        }
        style={onCloseSearch ? [styles.header, styles.floatingHeader] : styles.header}
      >
        {onCloseSearch ? <View pointerEvents="none" style={styles.topFade} /> : null}
        <View style={styles.title}>{screenTitle}</View>
        <View pointerEvents="box-none" style={styles.controls}>
          <AllEntriesFilterBar
            filterCount={filterCount}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            onCloseSearch={onCloseSearch}
            onOpenFilter={() => {
              Keyboard.dismiss();
              setIsFilterSheetOpen(true);
            }}
          >
            {!onCloseSearch && activeFilters}
          </AllEntriesFilterBar>
          {!scrollTotals && totals}
        </View>
      </View>
      <FlatList
        ref={listRef}
        windowSize={NativeAdCacheConfig.listWindowSize}
        {...RefreshableScrollBehavior}
        automaticallyAdjustKeyboardInsets
        scrollIndicatorInsets={overlap ? { top: overlap } : undefined}
        keyboardDismissMode="on-drag"
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            progressViewOffset={overlap}
            refreshing={isPullRefreshing}
            onRefresh={onPullRefresh}
            tintColor={getAppColors().primary}
            colors={[getAppColors().primary]}
          />
        }
        contentContainerStyle={overlap ? [contentStyle, { paddingTop: overlap }] : contentStyle}
        data={feedItems}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={
          <>
            {onCloseSearch && activeFilters ? (
              <View style={styles.scrollSummary}>{activeFilters}</View>
            ) : null}
            {scrollTotals && totals ? <View style={styles.scrollSummary}>{totals}</View> : null}
            {clipboardSuggestion}
            {isLoadMoreError ? null : retry}
          </>
        }
        ListEmptyComponent={
          isPullRefreshing || errorMessage ? (
            <View style={styles.emptyState} />
          ) : isRefreshing ? (
            <View style={styles.emptyState}>
              <ActivityIndicator
                color={getAppColors().primary}
                accessibilityLabel={AllEntriesFilterCopy.loadingLabel}
              />
              <Text style={styles.emptyHint}>{AllEntriesFilterCopy.loadingLabel}</Text>
            </View>
          ) : hasAppliedFilters ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>{AllEntriesFilterCopy.emptyFilterTitle}</Text>
              <Text style={styles.emptyHint}>{AllEntriesFilterCopy.emptyFilterHint}</Text>
            </View>
          ) : (
            <LedgerEntryEmptyState />
          )
        }
        ListFooterComponent={
          <>
            {isLoadMoreError ? retry : null}
            {isLoadingMore ? (
              <View style={styles.loadingMoreState}>
                <Text style={styles.loadingMoreLabel}>기록을 불러오는 중이에요.</Text>
              </View>
            ) : null}
            <AppFooterContentInset />
          </>
        }
        onEndReached={() => {
          if (!hasMore || isLoadMoreError) {
            return;
          }

          void loadMoreEntries();
        }}
        onEndReachedThreshold={EntryListScrollUi.loadMoreThreshold}
        renderItem={({ item }) =>
          item.type === "native-ad" ? (
            <AppNativeAdCard cache={nativeAdCache} slotIndex={item.slotIndex} />
          ) : (
            <LedgerEntryListItem
              categoryIconByKey={categoryIconByKey}
              categoryLabelById={categoryLabelById}
              entry={item.entry}
              onDeleteEntry={(entry) => {
                showLedgerEntryDeleteAlert(entry, handleDeleteEntry);
              }}
              onAddFrequentEntry={onAddFrequentEntry}
              onDuplicateEntry={onDuplicateEntry}
              onEditEntry={onEditEntry}
              onPrepayInstallmentEntry={(entry) => {
                void handlePrepayInstallmentEntry(entry);
              }}
              showsDate
            />
          )
        }
        style={overlap ? [styles.list, { marginTop: -overlap }] : styles.list}
      />
      {isFilterSheetOpen ? (
        <AllEntriesFilterSheet
          categories={categories}
          dateRange={dateRange}
          entryTypeFilter={entryTypeFilter}
          memberOptions={memberOptions}
          memberKeys={memberKeys}
          onApply={(nextEntryTypeFilter, nextCategoryIds, nextDateRange, nextMemberKeys) => {
            setMemberKeys(nextMemberKeys);
            setDateRange(nextDateRange);
            setEntryTypeFilter(nextEntryTypeFilter);
            setSelectedCategoryIds([...nextCategoryIds]);
          }}
          onClose={() => setIsFilterSheetOpen(false)}
          selectedCategoryIds={selectedCategoryIds}
        />
      ) : null}
    </SafeAreaView>
  );

  async function handleDeleteEntry(entry: LedgerEntry, scope: LedgerEntryDeleteScope) {
    const didDelete = await onDeleteEntry(entry, scope);
    if (!didDelete) {
      return;
    }

    const deletedEntryIds =
      scope === LedgerEntryDeleteScopes.installmentGroup && entry.installmentGroupId
        ? entries
            .filter((currentEntry) => currentEntry.installmentGroupId === entry.installmentGroupId)
            .map((currentEntry) => currentEntry.id)
        : [entry.id];
    removeEntriesFromFeed(deletedEntryIds);
  }

  async function handlePrepayInstallmentEntry(entry: LedgerEntry) {
    if (await onPrepayInstallmentEntry(entry)) {
      await refreshEntries();
    }
  }
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: getAppColors().screenBackground,
      paddingTop: AppLayout.compactGap,
    },
    header: {
      paddingBottom: AppLayout.cardGap,
    },
    floatingHeader: { zIndex: 1 },
    topFade: scrollEdgeFade(getAppColors().screenBackground, "top"),
    title: {
      paddingHorizontal: AppLayout.screenPadding,
    },
    controls: {
      gap: AppLayout.cardGap,
      paddingHorizontal: AppLayout.screenPadding,
    },
    scrollSummary: {
      paddingHorizontal: AppLayout.screenPadding,
      paddingBottom: AppLayout.cardGap,
    },
    list: {
      flex: 1,
    },
    listContent: {
      paddingBottom: 24,
    },
    emptyContent: {
      flexGrow: 1,
    },
    emptyState: {
      alignItems: "center",
      justifyContent: "center",
      minHeight: 180,
      gap: 6,
    },
    loadingMoreState: {
      alignItems: "center",
      paddingVertical: 12,
    },
    loadingMoreLabel: {
      color: getAppColors().mutedText,
      fontSize: AppFontSize.caption,
      fontWeight: "600",
    },
    emptyTitle: {
      color: getAppColors().text,
      fontSize: AppFontSize.body,
      fontWeight: "700",
    },
    emptyHint: {
      color: getAppColors().mutedText,
      fontSize: AppFontSize.caption,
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
