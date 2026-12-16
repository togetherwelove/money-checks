export const PhotoAttachmentUi = {
  cardGap: 4,
  cardMargin: 2,
  radius: 8,
  thumbnailSize: 104,
} as const;

export const PhotoAttachmentCopy = {
  addAction: "사진 고르기",
  count: (count: number) => `첨부 ${count}개`,
  preview: (name: string) => `${name} 미리보기`,
  removeAction: "삭제",
  removeLabel: (name: string) => `${name} 삭제`,
} as const;
