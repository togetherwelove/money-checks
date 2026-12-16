import { useLayoutEffect, useState } from "react";

import { EntryRegistrationCopy } from "../constants/entryRegistration";
import { fetchLedgerEntries } from "../lib/ledgerEntries";
import { logAppError } from "../lib/logAppError";
import { showNativeToast } from "../lib/nativeToast";
import type { LedgerAppScreen } from "../types/app";
import type { LedgerEntry } from "../types/ledger";

type EditSelection = Pick<LedgerEntry, "id" | "date"> & {
  bookId: string;
  screen: LedgerAppScreen;
  onLoaded: (entry: LedgerEntry) => void;
};

export function useEntryEditRequest(
  bookId: string | undefined,
  screen: LedgerAppScreen,
  ready: boolean,
) {
  const [selection, setSelection] = useState<EditSelection | null>(null);
  const isCurrent = selection?.bookId === bookId && selection?.screen === screen;

  useLayoutEffect(() => {
    if (!selection) return;
    if (!isCurrent) {
      setSelection(null);
      return;
    }
    // A refresh of the same book temporarily locks the composer. Keep the user's selection.
    if (!ready) return;
    const { bookId: selectedBookId, date, id, onLoaded } = selection;
    const request = new AbortController();
    const load = async () => {
      try {
        const entries = await fetchLedgerEntries(selectedBookId, date, date, {
          signal: request.signal,
        });
        if (request.signal.aborted) return;
        const latest = entries.find((candidate) => candidate.id === id);
        if (!latest) throw new Error(EntryRegistrationCopy.editLoadError);
        onLoaded(latest);
      } catch (error) {
        if (request.signal.aborted) return;
        logAppError("App", error, { step: "load_entry_for_edit" });
        showNativeToast(EntryRegistrationCopy.editLoadError);
      } finally {
        if (!request.signal.aborted) setSelection(null);
      }
    };
    void load();
    return () => request.abort();
  }, [selection, isCurrent, ready]);

  const loadEntryForEdit = (entry: LedgerEntry, onLoaded: EditSelection["onLoaded"]) => {
    if (bookId) setSelection({ bookId, screen, id: entry.id, date: entry.date, onLoaded });
  };

  return { isLoadingEntryForEdit: isCurrent && ready, loadEntryForEdit };
}
