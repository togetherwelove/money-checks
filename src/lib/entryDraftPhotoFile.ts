import { Directory, File, Paths } from "expo-file-system";
import { randomUUID } from "expo-crypto";
import { ENTRY_DRAFT_PHOTO_DIRECTORY } from "../constants/entryPhotos";

export async function persistEntryDraftPhoto(uri: string, fileName: string): Promise<string> {
  const directory = new Directory(Paths.document, ENTRY_DRAFT_PHOTO_DIRECTORY);
  directory.create({ idempotent: true, intermediates: true });
  const extension = fileName.match(/\.[a-z0-9]+$/i)?.[0] ?? ".jpg";
  const destination = new File(directory, `${randomUUID()}${extension}`);
  await new File(uri).copy(destination);
  return destination.uri;
}

export function isEntryDraftPhoto(uri: string): boolean {
  return uri.startsWith(new Directory(Paths.document, ENTRY_DRAFT_PHOTO_DIRECTORY).uri);
}

export function canReadEntryDraftPhoto(uri: string): boolean {
  return !isEntryDraftPhoto(uri) || new File(uri).exists;
}

export function removeEntryDraftPhoto(uri: string): void {
  if (isEntryDraftPhoto(uri)) new File(uri).delete();
}

export function removeCachedPhoto(uri: string): void {
  try {
    const file = new File(uri);
    const cache = Paths.cache.uri.replace(/\/$/, "");
    if (file.uri.startsWith(`${cache}/`) && file.exists) file.delete();
  } catch {
    // The system may already have evicted this temporary file.
  }
}
