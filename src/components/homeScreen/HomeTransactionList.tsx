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
import { AppLayout } from "../../constants/layout";
import { ReadingTextProps } from "../../constants/textLayout";
import { AppFontSize, AppLineHeight } from "../../constants/typography";
import { createThemeValue } from "../../lib/appTheme";
import { RefreshableScrollBehavior } from "../../constants/scroll";
import { ResponsivePageContentStyle } from "../../constants/uiStyles";
import { useEntryAppendScroll } from "../../hooks/useEntryAppendScroll";
import { usePullToRefresh } from "../../hooks/usePullToRefresh";
import { HomeScreenUi } from "../../constants/home";
import type { LedgerEntry } from "../../types/ledger";
import type { LedgerEntryDeleteHandler } from "../../types/ledgerEntryDeletion";
import type { InstallmentPrepaymentHandler } from "../../types/installmentTransactions";
import { LedgerEntryEmptyState } from "../LedgerEntryEmptyState";
import { LedgerEntryList } from "../LedgerEntryList";
import { showLedgerEntryDeleteAlert } from "../ledgerEntryDeleteAlert";

type HomeTransactionListProps = {
  activeBookId: string | null;
  entries: LedgerEntry[];
  isLoading: boolean;
  hasError: boolean;
  onRefresh: () => Promise<void>;
  selectedDate: string;
  onDeleteEntry: LedgerEntryDeleteHandler;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
  inlineSuggestion?: ReactNode;
  topInset: number;
  bottomInset: number;
  entryHint?: string;
};

export function HomeTransactionList({
  activeBookId,
  entries,
  isLoading,
  hasError,
  onRefresh,
  selectedDate,
  onDeleteEntry,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditEntry,
  onPrepayInstallmentEntry,
  inlineSuggestion,
  topInset,
  bottomInset,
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
          progressViewOffset={topInset}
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
      automaticallyAdjustContentInsets={false}
      contentInsetAdjustmentBehavior="never"
      contentContainerStyle={{ flexGrow: 1, paddingTop: topInset, paddingBottom: bottomInset }}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      style={styles.scroll}
    >
      {entryHint ? (
        <Text {...ReadingTextProps} style={styles.hint}>
          {entryHint}
        </Text>
      ) : null}
      {isLoading && entries.length === 0 && !isPullRefreshing ? (
        <View style={styles.loading}>
          <ActivityIndicator color={getAppColors().primary} size="small" />
        </View>
      ) : entries.length > 0 ? (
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
      ) : !isPullRefreshing && !hasError && !entryHint ? (
        <LedgerEntryEmptyState />
      ) : null}
      {inlineSuggestion}
    </ScrollView>
  );
}

const getStyles = createThemeValue(() =>
  StyleSheet.create({
    hint: {
      padding: AppLayout.cardContentPadding,
      textAlign: "center",
      fontSize: AppFontSize.caption,
      lineHeight: AppLineHeight.caption,
      fontWeight: "500",
      color: getAppColors().mutedText,
    },
    scroll: {
      ...ResponsivePageContentStyle,
      flex: 1,
    },
    loading: {
      minHeight: HomeScreenUi.transactionMinimumHeight,
      justifyContent: "center",
    },
  }),
);
