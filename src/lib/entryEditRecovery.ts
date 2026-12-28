import { ENTRY_PHOTO_LIMIT } from "../constants/entryPhotos";
import type { LedgerEntry, LedgerEntryDraft } from "../types/ledger";
import { createDraftFromEntry } from "../utils/ledgerEntries";

const editableFields = [
  "date",
  "type",
  "amount",
  "content",
  "note",
  "assetLink",
  "categoryId",
  "category",
  "targetMemberId",
] as const;
type EditableField = (typeof editableFields)[number];

export function changedEntryFields(draft: LedgerEntryDraft, entry: LedgerEntry, userId: string) {
  const original = createDraftFromEntry(entry, userId);
  return editableFields.filter(
    (key) => JSON.stringify(original[key]) !== JSON.stringify(draft[key]),
  );
}

// A stale draft is never submitted automatically. Offer a review based on the fresh row.
// Do not resurrect a removed attachment, undo a new installment plan or reuse a committed request.
export function reviewEntryChanges(
  latest: LedgerEntry,
  userId: string,
  stored: LedgerEntryDraft,
  changes: EditableField[],
) {
  const draft = createDraftFromEntry(latest, userId);
  for (const key of editableFields) {
    if (changes.includes(key)) Object.assign(draft, { [key]: stored[key] });
  }
  if (changes.includes("targetMemberId")) draft.targetMemberName = stored.targetMemberName;
  if (changes.includes("categoryId")) draft.category = stored.category;
  const additions = stored.photoAttachments.filter(
    (photo) =>
      !photo.id && !latest.photoAttachments.some((current) => current.id === photo.uploadId),
  );
  draft.photoAttachments.push(
    ...additions.slice(0, ENTRY_PHOTO_LIMIT - draft.photoAttachments.length),
  );
  return draft;
}
