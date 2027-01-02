import { randomUUID } from "expo-crypto";
import { useEffect } from "react";
import { appStorage } from "../lib/appStorage";
import {
  clearEntryComposerDraft,
  persistEntryComposerDraft,
} from "../lib/entryComposerDraftStorage";
import { logAppError } from "../lib/logAppError";
import type { LedgerEntry, LedgerEntryDraft } from "../types/ledger";

type DraftContext = {
  userId: string;
  bookId: string | null;
  selectedDate: string;
  draft: LedgerEntryDraft;
  sourceEntry?: LedgerEntry;
  isPristine: boolean;
};

export function useEntryDraftPersistence({
  userId,
  bookId,
  selectedDate,
  draft,
  sourceEntry,
  isPristine,
}: DraftContext) {
  useEffect(() => {
    try {
      if (isPristine) clearEntryComposerDraft(appStorage, userId, bookId, sourceEntry);
      else persistEntryComposerDraft(appStorage, userId, bookId, draft, selectedDate, sourceEntry);
    } catch (error) {
      logAppError("EntryComposer", error, { step: "persist_draft" });
    }
  }, [bookId, draft, isPristine, selectedDate, sourceEntry, userId]);

  const clearDraft = () => {
    try {
      clearEntryComposerDraft(appStorage, userId, bookId, sourceEntry);
    } catch (error) {
      logAppError("EntryComposer", error, { step: "clear_draft" });
    }
  };

  // Persist request and upload IDs before the first network write so a restart can retry safely.
  const prepareSave = (paymentChoice?: string | null) => {
    const pending = {
      ...draft,
      ...(draft.payment && paymentChoice !== undefined
        ? { payment: { ...draft.payment, choice: paymentChoice } }
        : {}),
      requestId:
        draft.requestId ?? (sourceEntry ? undefined : draft.assetLink?.requestId) ?? randomUUID(),
      photoAttachments: draft.photoAttachments.map((photo) =>
        photo.id || photo.uploadId ? photo : { ...photo, uploadId: randomUUID() },
      ),
    };
    try {
      persistEntryComposerDraft(appStorage, userId, bookId, pending, selectedDate, sourceEntry);
      return pending;
    } catch (error) {
      logAppError("EntryComposer", error, { step: "persist_pending_save" });
      return null;
    }
  };

  // Transfer an incoming payment only once the composer can restore it on relaunch.
  const persistImport = (incoming: LedgerEntryDraft) => {
    if (!bookId || sourceEntry) return false;
    try {
      persistEntryComposerDraft(appStorage, userId, bookId, incoming, selectedDate);
      return true;
    } catch {
      return false;
    }
  };

  return { clearDraft, prepareSave, persistImport };
}
