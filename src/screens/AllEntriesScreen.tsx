import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { SignedInStackParamList, SignedInTabParamList } from "../app/signedInNavigation";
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
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { AppNativeAdCard } from "../components/AppNativeAdCard";
import { AppFooterContentInset } from "../components/AppFooterContentInset";
import { AllEntriesFilterBar } from "../components/allEntries/AllEntriesFilterBar";
import { AllEntriesFilterSheet } from "../components/allEntries/AllEntriesFilterSheet";
import { showLedgerEntryDeleteAlert } from "../components/ledgerEntryDeleteAlert";
import { LedgerEntryListItem } from "../components/LedgerEntryListItem";
import {
  type AllEntriesEntryTypeFilter,
  AllEntriesEntryTypeFilters,
  AllEntriesFilterCopy,
} from "../constants/allEntries";
import { getAppColors } from "../constants/colors";
import { RefreshableScrollBehavior, EntryListScrollUi } from "../constants/scroll";
import { AppLayout } from "../constants/layout";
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
import type { InstallmentPrepaymentHandler } from "../types/installmentTransactions";

type AllEntriesScreenProps = {
  activeBook: LedgerBook | null;
  currentUserId: string;
  entryAppend?: ReactNode;
  onDeleteEntry: LedgerEntryDeleteHandler;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
  screenTitle: ReactNode;
  showsNativeAds: boolean;
  reportCategoryFilter?: ReportCategoryFilter;
};

export function AllEntriesScreen({
  activeBook,
  currentUserId,
  entryAppend,
  onDeleteEntry,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditEntry,
  onPrepayInstallmentEntry,
  screenTitle,
  showsNativeAds,
  reportCategoryFilter,
}: AllEntriesScreenProps) {
  const styles = getStyles();
  useAppTheme();
  const navigation =
    useNavigation<NativeStackNavigationProp<SignedInStackParamList, "all-entries">>();
  const listRef = useRef<FlatList<AllEntriesFeedItem>>(null);
  const isListAtTop = useRef(true);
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
  );
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>(
    () => initialFilter?.categories.map((category) => category.id) ?? [],
  );
  const deferredSearchQuery = useDeferredValue(searchQuery.trim());
  const categories = useLedgerCategories(activeBookId);
  const categoryIconByKey = useLedgerCategoryIconMap(activeBookId);
  const queryCategoryIds = useMemo(() => [...new Set(selectedCategoryIds)], [selectedCategoryIds]);
  const categoryLabelById = useMemo(
    () => new Map(categories.map((category) => [category.id, category.label])),
    [categories],
  );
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
  const hasAppliedFilters =
    deferredSearchQuery.length > 0 ||
    entryTypeFilter !== AllEntriesEntryTypeFilters.all ||
    selectedCategoryIds.length > 0 ||
    memberKeys.length > 0 ||
    Boolean(dateRange);
  // This callback changes with the book and query, clearing any previous pull indicator.
  const { isPullRefreshing, onPullRefresh } = usePullToRefresh(refreshEntries, refreshEntries);
  useEffect(() => {
    const tabs = navigation.getParent<BottomTabNavigationProp<SignedInTabParamList>>();
    return tabs?.addListener("tabPress", (event) => {
      // Both footers request popToTop on reselection. Scroll the list directly because it follows the filters.
      if (!event.data?.behavior?.popToTop || !navigation.isFocused()) return;
      if (navigation.getState().routes[0]?.name !== "all-entries") return;
      if (!isListAtTop.current) {
        listRef.current?.scrollToOffset({ offset: 0, animated: true });
        return;
      }
      if (!isRefreshing) void onPullRefresh();
    });
  }, [isRefreshing, navigation, onPullRefresh]);
  const feedItems = useMemo(() => {
    if (showsNativeAds) {
      return buildAllEntriesFeedItems(entries);
    }

    return entries.map((entry) => ({
      entry,
      key: entry.id,
      type: "entry" as const,
    }));
  }, [entries, showsNativeAds]);

  const retryDisabled = isRefreshing || isLoadingMore;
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
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.title}>{screenTitle}</View>
        <View style={styles.controls}>
          <AllEntriesFilterBar
            dateRange={dateRange}
            onRemoveDateRange={() => setDateRange(null)}
            categories={categories}
            reportCategories={initialFilter?.categories}
            members={memberOptions.members}
            memberKeys={memberKeys}
            onRemoveMember={(key) => setMemberKeys((keys) => keys.filter((id) => id !== key))}
            entryTypeFilter={entryTypeFilter}
            onChangeSearchQuery={setSearchQuery}
            onOpenFilter={() => setIsFilterSheetOpen(true)}
            onRemoveCategory={(categoryId) => {
              setSelectedCategoryIds((currentCategoryIds) =>
                currentCategoryIds.filter((currentCategoryId) => currentCategoryId !== categoryId),
              );
            }}
            onRemoveEntryType={() => {
              setEntryTypeFilter(AllEntriesEntryTypeFilters.all);
            }}
            searchQuery={searchQuery}
            selectedCategoryIds={selectedCategoryIds}
          />
          {hasAppliedFilters || searchQuery.trim() ? (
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
          ) : null}
        </View>
      </View>
      <FlatList
        ref={listRef}
        windowSize={NativeAdCacheConfig.listWindowSize}
        {...RefreshableScrollBehavior}
        onScroll={({ nativeEvent }) => {
          isListAtTop.current = nativeEvent.contentOffset.y <= 0;
        }}
        refreshControl={
          <RefreshControl
            refreshing={isPullRefreshing}
            onRefresh={onPullRefresh}
            tintColor={getAppColors().primary}
            colors={[getAppColors().primary]}
          />
        }
        contentContainerStyle={entries.length === 0 ? styles.emptyContent : styles.listContent}
        data={feedItems}
        keyExtractor={(item) => item.key}
        ListHeaderComponent={
          <>
            {entryAppend}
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
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>
                {hasAppliedFilters
                  ? AllEntriesFilterCopy.emptyFilterTitle
                  : "표시할 기록이 없어요."}
              </Text>
              <Text style={styles.emptyHint}>
                {hasAppliedFilters
                  ? AllEntriesFilterCopy.emptyFilterHint
                  : "새로운 기록을 추가해 보세요."}
              </Text>
            </View>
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
        style={styles.list}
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
    </View>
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
    title: {
      paddingHorizontal: AppLayout.screenPadding,
    },
    controls: {
      gap: AppLayout.cardGap,
      paddingHorizontal: AppLayout.screenPadding,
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
