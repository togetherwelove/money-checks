import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { FrequentEntryCopy as Copy, FrequentEntryConfig } from "../../constants/frequentEntries";
import { SectionLayout } from "../../constants/layout";
import { LedgerQueryConfig } from "../../constants/ledgerQueries";
import { getNoteTextStyle } from "../../constants/uiStyles";
import { useAppTheme } from "../../hooks/useAppTheme";
import type { FrequentEntry } from "../../lib/frequentEntries";
import { fetchLedgerEntriesPage } from "../../lib/ledgerEntries";
import { runStartupCheck } from "../../lib/startupCheck";
import type { LedgerEntry } from "../../types/ledger";
import { ActionButton } from "../ActionButton";
import { SettingsGroup, SettingsHeading } from "../appSettings/SettingsGroup";
import { FrequentEntryRow } from "./FrequentEntryRow";

type Props = {
  bookId: string;
  saved: readonly FrequentEntry[];
  onAdd: (entry: LedgerEntry) => void;
};

export function RecentFrequentEntryPicker({ bookId, saved, onAdd }: Props) {
  useAppTheme();
  const [attempt, setAttempt] = useState(0);
  const [entries, setEntries] = useState<LedgerEntry[] | null>();

  useEffect(() => {
    setEntries(undefined);
    const controller = new AbortController();
    // Match the calendar's long-press action. Only request the latest page when opened.
    void runStartupCheck(
      (signal) =>
        fetchLedgerEntriesPage(bookId, {
          ascending: false,
          limit: LedgerQueryConfig.allEntriesPageSize,
          signal,
        }),
      controller.signal,
    )
      .then(({ entries }) => {
        if (!controller.signal.aborted) setEntries(entries);
      })
      .catch(() => {
        if (!controller.signal.aborted) setEntries(null);
      });
    return () => controller.abort();
  }, [bookId, attempt]);

  const savedIds = new Set(saved.map((entry) => entry.id));
  const available = entries?.filter((entry) => !savedIds.has(entry.id));

  return (
    <View style={SectionLayout.group}>
      <SettingsHeading title={Copy.addRecent} />
      {entries === undefined ? (
        <ActivityIndicator accessibilityLabel={Copy.loading} />
      ) : entries === null ? (
        <>
          <Text style={getNoteTextStyle()}>{Copy.recentError}</Text>
          <ActionButton label={Copy.retry} onPress={() => setAttempt((value) => value + 1)} />
        </>
      ) : available?.length ? (
        <>
          <Text style={getNoteTextStyle()}>{Copy.chooseRecent}</Text>
          <SettingsGroup>
            {available.map((entry) => (
              <FrequentEntryRow
                key={entry.id}
                entry={entry}
                description={[entry.date, entry.category, entry.targetMemberName]
                  .filter(Boolean)
                  .join(FrequentEntryConfig.separator)}
                onPress={() => onAdd(entry)}
              />
            ))}
          </SettingsGroup>
        </>
      ) : (
        <Text style={getNoteTextStyle()}>{entries.length ? Copy.allAdded : Copy.empty}</Text>
      )}
    </View>
  );
}
