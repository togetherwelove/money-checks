import { StyleSheet, View } from "react-native";

import { AppLayout } from "../constants/layout";
import { useLedgerCategoryIconMap } from "../hooks/useLedgerCategoryIconMap";
import { useLedgerCategoryLabelMap } from "../hooks/useLedgerCategoryLabelMap";
import type { LedgerEntry } from "../types/ledger";
import type { InstallmentPrepaymentHandler } from "../types/installmentTransactions";
import { LedgerEntryListItem } from "./LedgerEntryListItem";

type LedgerEntryListProps = {
  activeBookId?: string | null;
  entries: LedgerEntry[];
  onDeleteEntry: (entry: LedgerEntry) => void | Promise<void>;
  onAddFrequentEntry?: (entry: LedgerEntry) => void;
  onDuplicateEntry: (entry: LedgerEntry) => void;
  onEditEntry: (entry: LedgerEntry) => void;
  onPrepayInstallmentEntry: InstallmentPrepaymentHandler;
};

export function LedgerEntryList({
  activeBookId = null,
  entries,
  onDeleteEntry,
  onAddFrequentEntry,
  onDuplicateEntry,
  onEditEntry,
  onPrepayInstallmentEntry,
}: LedgerEntryListProps) {
  const categoryIconByKey = useLedgerCategoryIconMap(activeBookId);
  const categoryLabelById = useLedgerCategoryLabelMap(activeBookId);

  return (
    <View style={styles.list}>
      {entries.map((entry) => (
        <LedgerEntryListItem
          categoryIconByKey={categoryIconByKey}
          categoryLabelById={categoryLabelById}
          entry={entry}
          key={entry.id}
          onDeleteEntry={onDeleteEntry}
          onAddFrequentEntry={onAddFrequentEntry}
          onDuplicateEntry={onDuplicateEntry}
          onEditEntry={onEditEntry}
          onPrepayInstallmentEntry={onPrepayInstallmentEntry}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: AppLayout.listItemGap,
  },
});
