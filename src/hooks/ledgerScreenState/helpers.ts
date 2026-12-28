import {
  fetchLedgerEntriesByInstallmentGroup,
  fetchLedgerEntriesSummary,
} from "../../lib/ledgerEntries";
import { deleteLedgerEntry, saveLedgerDraft } from "../../lib/ledgerWrites";
import type { LedgerEntry } from "../../types/ledger";
import { addMonths, getMonthKey, parseIsoDate } from "../../utils/calendar";
import { getLedgerMonthEnd, getLedgerMonthStart } from "../../utils/ledgerMonthWindow";
import type { BusyTaskTracker } from "./types";

export async function loadLedgerMonthsEntries(
  bookId: string,
  months: Date[],
): Promise<Record<string, LedgerEntry[]>> {
  if (months.length === 0) {
    return {};
  }

  const sortedMonths = [...months].sort((left, right) => left.getTime() - right.getTime());
  const requestedMonthKeys = new Set(months.map(getMonthKey));
  const entriesByMonthKey = Object.fromEntries(
    months.map((month) => [getMonthKey(month), [] as LedgerEntry[]]),
  );
  const entryGroups = await Promise.all(
    splitContiguousMonths(sortedMonths).map((monthGroup) => {
      const firstMonth = monthGroup[0];
      const lastMonth = monthGroup[monthGroup.length - 1];
      if (!firstMonth || !lastMonth) {
        return Promise.resolve([]);
      }

      return fetchLedgerEntriesSummary(
        bookId,
        getLedgerMonthStart(firstMonth),
        getLedgerMonthEnd(lastMonth),
      );
    }),
  );

  for (const entry of entryGroups.flat()) {
    const monthKey = getMonthKey(parseIsoDate(entry.date));
    if (!requestedMonthKeys.has(monthKey)) {
      continue;
    }

    entriesByMonthKey[monthKey]?.push(entry);
  }

  return entriesByMonthKey;
}

function splitContiguousMonths(months: Date[]): Date[][] {
  return months.reduce<Date[][]>((groups, month) => {
    const currentGroup = groups[groups.length - 1];
    const previousMonth = currentGroup?.[currentGroup.length - 1];

    if (
      !currentGroup ||
      !previousMonth ||
      getMonthKey(addMonths(previousMonth, 1)) !== getMonthKey(month)
    ) {
      groups.push([month]);
      return groups;
    }

    currentGroup.push(month);
    return groups;
  }, []);
}

type SaveOptions = {
  activeBookId: string;
  requestId?: string;
  trackBusyTask: BusyTaskTracker;
  userId: string;
};

export async function saveLedgerEntry(
  params: SaveOptions & {
    editingEntryId: string;
    entry: LedgerEntry;
    previousPhotos: LedgerEntry["photoAttachments"];
    syncPhotoAttachments: boolean;
  },
): Promise<LedgerEntry> {
  const saved = await params.trackBusyTask(() =>
    saveLedgerDraft(params, [params.entry], {
      id: params.editingEntryId,
      previousPhotos: params.syncPhotoAttachments ? params.previousPhotos : undefined,
    }),
  );
  return saved[0];
}

export async function saveLedgerEntries(params: SaveOptions & { entries: LedgerEntry[] }) {
  return params.trackBusyTask(() => saveLedgerDraft(params, params.entries));
}

export async function removeLedgerEntry(entryId: string): Promise<void> {
  await deleteLedgerEntry(entryId);
}

export async function loadInstallmentEntries(
  activeBookId: string,
  installmentGroupId: string,
  trackBusyTask: BusyTaskTracker,
  includePhotoAttachments = false,
): Promise<LedgerEntry[]> {
  return trackBusyTask(() =>
    fetchLedgerEntriesByInstallmentGroup(activeBookId, installmentGroupId, {
      includePhotoAttachments,
    }),
  );
}
