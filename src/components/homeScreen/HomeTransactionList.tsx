import { useAppTheme } from "../../hooks/useAppTheme";
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type { ReactNode } from "react";

import { getAppColors } from "../../constants/colors";
import { EntryAppendCopy } from "../../constants/entryAppend";
import { AppLayout } from "../../constants/layout";
import { CompactTextProps, ReadingTextProps } from "../../constants/textLayout";
import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { createThemeValue } from "../../lib/appTheme";
import { parseIsoDate } from "../../utils/calendar";
import { RefreshableScrollBehavior } from "../../constants/scroll";
import { ResponsivePageContentStyle } from "../../constants/uiStyles";
import { useEntryAppendScroll } from "../../hooks/useEntryAppendScroll";
import { usePullToRefresh } from "../../hooks/usePullToRefresh";
import { HomeScreenUi } from "../../constants/home";
import type { LedgerEntry } from "../../types/ledger";
import type { LedgerEntryDeleteHandler } from "../../types/ledgerEntryDeletion";
import type { InstallmentPrepaymentHandler } from "../../types/installmentTransactions";
import { LedgerEntryList } from "../LedgerEntryList";
import { showLedgerEntryDeleteAlert } from "../ledgerEntryDeleteAlert";

type HomeTransactionListProps = {
  activeBookId: string | null;
  entries: LedgerEntry[];
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  selectedDate: string;
  onDeleteEntry: LedgerEntryDeleteHandler;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
  inlineSuggestion?: ReactNode;
  entryHint?: string;
};

export function HomeTransactionList({
  activeBookId,
  entries,
  isLoading,
  onRefresh,
  selectedDate,
  onDeleteEntry,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditEntry,
  onPrepayInstallmentEntry,
  inlineSuggestion,
  entryHint,
}: HomeTransactionListProps) {
  useAppTheme();
  const styles = getStyles();
  const scope = `${activeBookId}:${selectedDate}`;
  const { isPullRefreshing, onPullRefresh } = usePullToRefresh(onRefresh, scope);
  const scroll = useEntryAppendScroll(scope, isLoading, entries.length, Boolean(inlineSuggestion));
  return (
    <ScrollView
      {...RefreshableScrollBehavior}
      refreshControl={
        <RefreshControl
          refreshing={isPullRefreshing}
          onRefresh={() => {
            scroll.cancelPendingScroll();
            return onPullRefresh();
          }}
          tintColor={getAppColors().primary}
          colors={[getAppColors().primary]}
        />
      }
      ref={scroll.ref}
      onLayout={scroll.onLayout}
      onContentSizeChange={scroll.onContentSizeChange}
      onScrollBeginDrag={scroll.onScrollBeginDrag}
      onTouchStart={scroll.onTouchStart}
      nestedScrollEnabled
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      style={styles.scroll}
    >
      <View style={styles.heading} accessibilityRole="header">
        <Text {...CompactTextProps} style={styles.meta}>
          {EntryAppendCopy.day.format(parseIsoDate(selectedDate))}
        </Text>
        {!isLoading || entries.length > 0 ? (
          <Text {...CompactTextProps} style={styles.meta}>
            {EntryAppendCopy.count(entries.length)}
          </Text>
        ) : null}
      </View>
      {entryHint ? (
        <Text {...ReadingTextProps} style={[styles.meta, styles.hint]}>
          {entryHint}
        </Text>
      ) : null}
      {isLoading && entries.length === 0 && !isPullRefreshing ? (
        <View style={styles.loading}>
          <ActivityIndicator color={getAppColors().primary} size="small" />
        </View>
      ) : entries.length > 0 || !entryHint ? (
        <LedgerEntryList
          activeBookId={activeBookId}
          entries={entries}
          onDeleteEntry={(entry) => {
            showLedgerEntryDeleteAlert(entry, onDeleteEntry);
          }}
          onAddFrequentEntry={onAddFrequentEntry}
          onDuplicateEntry={onDuplicateEntry}
          onEditEntry={onEditEntry}
          onPrepayInstallmentEntry={onPrepayInstallmentEntry}
        />
      ) : null}
      {inlineSuggestion}
    </ScrollView>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    heading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: AppLayout.screenPadding * 2,
      paddingTop: AppLayout.screenPadding,
      paddingBottom: AppLayout.compactGap,
    },
    meta: {
      fontSize: AppFontSize.caption,
      lineHeight: AppLineHeight.caption,
      fontWeight: "500",
      color: getAppColors().mutedText,
    },
    hint: { padding: AppLayout.cardContentPadding, textAlign: "center" },
    scroll: {
      ...ResponsivePageContentStyle,
      flex: 1,
    },
    content: {
      flexGrow: 1,
    },
    loading: {
      minHeight: HomeScreenUi.transactionMinimumHeight,
      justifyContent: "center",
    },
  }),
);
