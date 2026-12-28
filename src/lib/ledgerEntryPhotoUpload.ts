import { ENTRY_PHOTO_BUCKET, ENTRY_PHOTO_STORAGE_FOLDER } from "../constants/entryPhotos";
import type { LedgerEntryPhotoAttachment } from "../types/ledger";
import { logAppWarning } from "./logAppError";
import { supabase } from "./supabase";

// A retry uses the same immutable object. The transaction checks ownership and
// existence before it replaces any links, including on a duplicate upload.
type UploadContext = {
  p_book: string;
  p_request: string;
  p_edit: string | null;
  p_version: string | null;
};
export async function stageEntryPhotos(
  photos: LedgerEntryPhotoAttachment[],
  userId: string,
  context: UploadContext,
) {
  const p_uploads = photos.flatMap((photo) =>
    !photo.id && photo.uploadId ? [photo.uploadId] : [],
  );
  let missing: string[] = [];
  if (p_uploads.length) {
    const { data, error } = await supabase.rpc("missing_ledger_photos", { ...context, p_uploads });
    if (error) throw error;
    if (!Array.isArray(data)) throw new Error("Missing photo status");
    missing = data;
  }
  const staged = [];
  for (const photo of photos) {
    if (photo.id) {
      staged.push({ id: photo.id });
      continue;
    }
    if (!photo.uploadId) throw new Error("Missing staged photo ID");
    staged.push({ upload_id: photo.uploadId, file_name: photo.fileName });
    if (!missing.includes(photo.uploadId)) continue;
    const { File } = await import("expo-file-system");
    const path = [userId, ENTRY_PHOTO_STORAGE_FOLDER, `${photo.uploadId}.jpg`].join("/");
    const body = await new File(photo.uri).arrayBuffer();
    const { error } = await supabase.storage
      .from(ENTRY_PHOTO_BUCKET)
      .upload(path, body, { contentType: "image/jpeg", upsert: false });
    if (error && !("statusCode" in error && String(error.statusCode) === "409")) throw error;
  }
  return staged;
}

export async function discardDetachedPhotos(paths: string[]) {
  if (!paths.length) return;
  try {
    const { error } = await supabase.storage.from(ENTRY_PHOTO_BUCKET).remove(paths);
    if (error) throw error;
  } catch (error) {
    logAppWarning("LedgerEntryPhotos", "Could not remove detached files.", {
      error,
      step: "remove_detached_files",
      fileCount: paths.length,
    });
  }
}
