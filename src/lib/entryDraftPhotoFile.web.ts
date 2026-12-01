export async function persistEntryDraftPhoto(uri: string, _fileName: string): Promise<string> {
  if (uri.startsWith("data:")) return uri;
  const response = await fetch(uri);
  if (!response.ok) throw new Error("첨부 사진을 읽지 못했어요.");
  const blob = await response.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("첨부 사진을 읽지 못했어요."));
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export function canReadEntryDraftPhoto(uri: string): boolean {
  return !uri.startsWith("blob:");
}

export function removeEntryDraftPhoto(_uri: string): void {}
