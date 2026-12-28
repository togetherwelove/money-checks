import {
  ENTRY_PHOTO_BUCKET,
  ENTRY_PHOTO_SIGNED_URL_EXPIRES_IN_SECONDS,
} from "../constants/entryPhotos";
import type { LedgerEntryPhotoAttachment } from "../types/ledger";
import type { EnrichedLedgerEntryPhotoAttachmentRow, ReceiptFileRow } from "../types/supabase";
import { supabase } from "./supabase";

type ReceiptFileAttachmentSource = Pick<
  ReceiptFileRow,
  "content_type" | "id" | "original_filename" | "storage_bucket" | "storage_path"
>;

export async function createLedgerEntryPhotoSignedUrlMap(
  receiptFileRows: EnrichedLedgerEntryPhotoAttachmentRow[],
): Promise<Map<string, string>> {
  return createSignedUrlMap(receiptFileRows);
}

export function mapLedgerEntryPhotoAttachmentFromReceiptFile(
  receiptFile: EnrichedLedgerEntryPhotoAttachmentRow,
  signedUrl?: string,
) {
  return mapLedgerEntryPhotoAttachment(receiptFile, signedUrl);
}

async function createSignedUrlMap(receiptFileRows: ReceiptFileAttachmentSource[]) {
  if (receiptFileRows.length === 0) {
    return new Map<string, string>();
  }

  const bucketFileRows = receiptFileRows.filter(
    (receiptFile) => receiptFile.storage_bucket === ENTRY_PHOTO_BUCKET,
  );
  const { data, error } = await supabase.storage.from(ENTRY_PHOTO_BUCKET).createSignedUrls(
    bucketFileRows.map((receiptFile) => receiptFile.storage_path),
    ENTRY_PHOTO_SIGNED_URL_EXPIRES_IN_SECONDS,
  );

  if (error) {
    throw error;
  }

  return new Map(
    bucketFileRows
      .map((receiptFile, index) => [receiptFile.id, data?.[index]?.signedUrl ?? ""] as const)
      .filter((entry) => entry[1]),
  );
}

function mapLedgerEntryPhotoAttachment(
  receiptFile: ReceiptFileAttachmentSource,
  signedUrl?: string,
) {
  return {
    fileName: receiptFile.original_filename,
    id: receiptFile.id,
    mimeType: receiptFile.content_type,
    storageBucket: receiptFile.storage_bucket,
    storagePath: receiptFile.storage_path,
    uri: signedUrl ?? "",
  } satisfies LedgerEntryPhotoAttachment;
}
