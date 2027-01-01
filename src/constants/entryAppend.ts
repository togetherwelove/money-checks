import type { ReactNode } from "react";
import { HeaderActionUi } from "./headerActions";
import { AppLayout } from "./layout";

export type EntryAppendAction = {
  selectedDate: string;
  disabled: boolean;
  hintLabel?: string;
  firstEntryHint?: ReactNode;
  onAdd: () => void;
};

export const EntryAppendUi = {
  iconSize: HeaderActionUi.iconSize,
  paddingStart: AppLayout.screenPadding + AppLayout.compactGap,
  paddingEnd: AppLayout.screenPadding * 2,
  compactPadding: AppLayout.listItemGap,
  hintMaxWidth: "90%",
  previewHeight: 64,
  previewRadius: 16,
  minimumListHeight: 52,
  previewTitleLines: 2,
  previewDescriptionBasis: "50%",
} as const;

export const EntryAppendCopy = {
  add: "내역 추가",
  review: "확인 후 추가",
  copied: (date: string, cancelled: boolean) =>
    `${date} · ${cancelled ? "복사한 결제 취소" : "복사한 결제"}`,
} as const;
