import type { LedgerEntry } from "../types/ledger";
import type { LedgerEntryRow } from "../types/supabase";
import { mapLedgerEntryRow } from "../utils/ledgerMapper";
import { resolveDisplayCurrency } from "./currencyPreference";
import { buildLedgerEntryMetadata } from "./ledgerEntryMetadata";
import { discardDetachedPhotos, stageEntryPhotos } from "./ledgerEntryPhotoUpload";
import { supabase } from "./supabase";

type SaveContext = { activeBookId: string; requestId?: string; userId: string };
type Edit = { id: string; previousPhotos?: LedgerEntry["photoAttachments"] };
type SavedDraft = { entries: LedgerEntryRow[]; removed: string[]; replayed: boolean };

function entryPayload(entry: LedgerEntry) {
  return {
    entry_type: entry.type,
    occurred_on: entry.date,
    amount: entry.amount,
    currency: entry.currency ?? resolveDisplayCurrency(),
    content: entry.content,
    category: entry.category,
    category_id: entry.categoryId,
    metadata: buildLedgerEntryMetadata(
      entry.targetMemberId ?? entry.authorId ?? "",
      entry.installmentStatus,
      entry.assetLink,
    ),
    note: entry.note,
  };
}

export async function saveLedgerDraft(
  { activeBookId, requestId, userId }: SaveContext,
  entries: LedgerEntry[],
  edit?: Edit,
): Promise<LedgerEntry[]> {
  const first = entries[0];
  if (!requestId || !first) throw new Error("Missing ledger request");
  if (edit && !first.updatedAt) throw new Error("ledger_entry_conflict");
  const photos = first.photoAttachments;
  const sync = edit ? !!edit.previousPhotos : photos.length > 0;
  const context = {
    p_book: activeBookId,
    p_request: requestId,
    p_edit: edit?.id ?? null,
    p_version: edit ? (first.updatedAt ?? null) : null,
  };
  const { data, error } = await supabase.rpc("save_ledger_draft", {
    ...context,
    p_entries: entries.map(entryPayload),
    p_before: edit?.previousPhotos?.map((photo) => photo.id) ?? [],
    p_photos: sync ? await stageEntryPhotos(photos, userId, context) : null,
  });
  if (error) throw error;
  const saved = data as SavedDraft;
  if (saved?.entries?.length !== entries.length) throw new Error("Incomplete ledger result");
  await discardDetachedPhotos(saved.removed);
  const attachments = photos.map((photo) => (photo.id ? photo : { ...photo, id: photo.uploadId }));
  return saved.entries.map((row, index) => {
    const original = entries[index];
    const mapped = mapLedgerEntryRow(row, original.authorName);
    return {
      ...original,
      ...mapped,
      authorHasBookAccess: original.authorHasBookAccess ?? Boolean(row.user_id),
      photoAttachments: attachments,
      targetMemberHasBookAccess:
        original.targetMemberHasBookAccess ?? Boolean(mapped.targetMemberId),
    };
  });
}

export async function deleteLedgerEntry(entryId: string) {
  const { data, error } = await supabase.rpc("delete_ledger_entry_with_photos", {
    p_entry: entryId,
  });
  if (error) throw error;
  await discardDetachedPhotos(data ?? []);
}
