import { ENTRY_PHOTO_LIMIT } from "../constants/entryPhotos";
import type { AppStorage } from "./appStorage.shared";
import type { LedgerEntry, LedgerEntryDraft, LedgerEntryPhotoAttachment } from "../types/ledger";
import { changedEntryFields, reviewEntryChanges } from "./entryEditRecovery";
import { ONE_TIME_INSTALLMENT_MONTHS } from "../utils/ledgerEntries";
import { canReadEntryDraftPhoto, removeEntryDraftPhoto } from "./entryDraftPhotoFile";

export { persistEntryDraftPhoto } from "./entryDraftPhotoFile";

export function readEntryComposerDraft(
  storage: AppStorage,
  userId: string,
  bookId: string | null,
  source?: LedgerEntry,
): { draft: LedgerEntryDraft; needsReview: boolean } | null {
  if (!bookId) return null;
  const key = resolveDraftKey(userId, bookId, source);
  try {
    const value = storage.getItem(key);
    if (!value) return null;
    const { originalUpdatedAt, editedFields, ...draft } = JSON.parse(value);
    if (!isValidDraft(draft)) {
      storage.removeItem(key);
      return null;
    }
    draft.photoAttachments = draft.photoAttachments.flatMap((photo) => {
      if (photo.id && source) {
        const current = source.photoAttachments.find((item) => item.id === photo.id);
        return current ? [current] : [];
      }
      return canReadEntryDraftPhoto(photo.uri) ? [photo] : [];
    });
    if (source && (!source.updatedAt || originalUpdatedAt !== source.updatedAt)) {
      return {
        draft: reviewEntryChanges(
          source,
          userId,
          draft,
          Array.isArray(editedFields) ? editedFields : [],
        ),
        needsReview: true,
      };
    }
    return { draft, needsReview: false };
  } catch {
    return null;
  }
}

export function persistEntryComposerDraft(
  storage: AppStorage,
  userId: string,
  bookId: string | null,
  draft: LedgerEntryDraft,
  selectedDate: string,
  source?: LedgerEntry,
) {
  if (!bookId) return;
  const key = resolveDraftKey(userId, bookId, source);
  const previousPhotos = readStoredPhotos(storage, key);
  if (!source && !hasDraftValues(draft, selectedDate, userId)) {
    storage.removeItem(key);
    removeUnusedDraftPhotos(previousPhotos, []);
    return;
  }
  const value = source
    ? {
        ...draft,
        originalUpdatedAt: source.updatedAt,
        editedFields: changedEntryFields(draft, source, userId),
        photoAttachments: draft.photoAttachments.map((photo) =>
          photo.id ? { id: photo.id } : photo,
        ),
      }
    : draft;
  storage.setItem(key, JSON.stringify(value));
  removeUnusedDraftPhotos(previousPhotos, draft.photoAttachments);
}

export function clearEntryComposerDraft(
  storage: AppStorage,
  userId: string,
  bookId: string | null,
  source?: LedgerEntry,
) {
  if (!bookId) return;
  const key = resolveDraftKey(userId, bookId, source);
  const previous = readStoredPhotos(storage, key);
  storage.removeItem(key);
  removeUnusedDraftPhotos(previous, []);
}

function resolveDraftKey(userId: string, bookId: string, source?: LedgerEntry) {
  const key = `entry-composer-draft:${encodeURIComponent(userId)}:${encodeURIComponent(bookId)}`;
  return source ? `${key}:edit:${source.id}` : key;
}

function readStoredPhotos(storage: AppStorage, key: string): LedgerEntryPhotoAttachment[] {
  try {
    const value = storage.getItem(key);
    if (!value) return [];
    const draft = JSON.parse(value) as Partial<LedgerEntryDraft>;
    return Array.isArray(draft.photoAttachments) ? draft.photoAttachments : [];
  } catch {
    return [];
  }
}

function removeUnusedDraftPhotos(
  previous: LedgerEntryPhotoAttachment[],
  next: LedgerEntryPhotoAttachment[],
) {
  const retainedUris = new Set(next.map((photo) => photo.uri));
  for (const photo of previous) {
    if (!photo.id && photo.uri && !retainedUris.has(photo.uri)) {
      try {
        removeEntryDraftPhoto(photo.uri);
      } catch {
        // Orphaned draft images can be removed the next time this draft changes.
      }
    }
  }
}

function isValidDraft(value: unknown): value is LedgerEntryDraft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Partial<LedgerEntryDraft>;
  return (
    typeof draft.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(draft.date) &&
    (draft.type === "income" || draft.type === "expense") &&
    typeof draft.amount === "string" &&
    typeof draft.targetMemberId === "string" &&
    typeof draft.content === "string" &&
    typeof draft.category === "string" &&
    typeof draft.categoryId === "string" &&
    Number.isFinite(draft.installmentMonths) &&
    typeof draft.note === "string" &&
    Array.isArray(draft.photoAttachments) &&
    draft.photoAttachments.length <= ENTRY_PHOTO_LIMIT
  );
}

function hasDraftValues(draft: LedgerEntryDraft, selectedDate: string, userId: string) {
  return Boolean(
    draft.assetLink ||
      draft.amount ||
      draft.content ||
      draft.category ||
      draft.categoryId ||
      draft.note ||
      draft.photoAttachments.length ||
      draft.date !== selectedDate ||
      draft.type !== "expense" ||
      draft.installmentMonths !== ONE_TIME_INSTALLMENT_MONTHS ||
      draft.targetMemberId !== userId,
  );
}
