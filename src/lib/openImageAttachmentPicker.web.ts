import type { ImagePickerAsset, ImagePickerOptions, ImagePickerResult } from "expo-image-picker";

export function openImageAttachmentPicker(options: ImagePickerOptions): Promise<ImagePickerResult> {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*";
  input.multiple = options.allowsMultipleSelection ?? false;
  input.hidden = true;
  const dialogs = document.querySelectorAll("dialog[open]");
  (dialogs[dialogs.length - 1] ?? document.body).append(input);

  return new Promise((resolve, reject) => {
    input.addEventListener(
      "cancel",
      () => {
        input.remove();
        resolve({ canceled: true, assets: null });
      },
      { once: true },
    );
    input.addEventListener(
      "change",
      () => {
        const files = Array.from(input.files ?? []);
        input.remove();
        if (!files.length) {
          resolve({ canceled: true, assets: null });
          return;
        }
        const limit = options.selectionLimit || files.length;
        void Promise.all(files.slice(0, limit).map(readImage)).then(
          (assets) => resolve({ canceled: false, assets }),
          reject,
        );
      },
      { once: true },
    );
    input.click();
  });
}

async function readImage(file: File): Promise<ImagePickerAsset> {
  const uri = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () =>
      typeof reader.result === "string"
        ? resolve(reader.result)
        : reject(new Error("사진을 읽지 못했어요."));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = uri;
  await image.decode();
  return { uri, width: image.naturalWidth, height: image.naturalHeight, fileName: file.name };
}
