import { Alert } from "react-native";
import { EntryRegistrationCopy as Copy } from "../../constants/entryRegistration";
import { appStorage } from "../../lib/appStorage";
import { readEntryComposerDraft } from "../../lib/entryComposerDraftStorage";
import { showNativeToast } from "../../lib/nativeToast";
import type { LedgerEntry, LedgerEntryDraft } from "../../types/ledger";
import { hasEntryComposerChanges } from "../../utils/entryComposer";
import { createDraftFromEntry } from "../../utils/ledgerEntries";

export function recoverEntryEdit(
  userId: string,
  bookId: string | null,
  entry: LedgerEntry,
  apply: (draft: LedgerEntryDraft) => void,
) {
  const recovery = readEntryComposerDraft(appStorage, userId, bookId, entry);
  if (!recovery || !hasEntryComposerChanges(recovery.draft, entry, userId)) {
    apply(createDraftFromEntry(entry, userId));
    return;
  }
  if (!recovery.needsReview) {
    apply(recovery.draft);
    showNativeToast(Copy.editRecovered);
    return;
  }
  Alert.alert(Copy.reviewChangesTitle, Copy.reviewChangesMessage, [
    {
      text: Copy.useLatest,
      style: "destructive",
      onPress: () => apply(createDraftFromEntry(entry, userId)),
    },
    { text: Copy.reviewChanges, onPress: () => apply(recovery.draft) },
  ]);
}
