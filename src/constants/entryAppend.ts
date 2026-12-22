import { HeaderActionUi } from "./headerActions";
import { AppLayout } from "./layout";

export type EntryAppendAction = {
  selectedDate: string;
  disabled: boolean;
  hintLabel?: string;
  onAdd: () => void;
};

export const EntryAppendUi = {
  iconSize: HeaderActionUi.iconSize,
  paddingStart: AppLayout.screenPadding + AppLayout.compactGap,
  paddingEnd: AppLayout.screenPadding * 2,
  compactPadding: AppLayout.listItemGap,
  previewHeight: 64,
  previewRadius: 16,
  minimumListHeight: 52,
  previewTitleLines: 2,
  previewDescriptionBasis: "50%",
} as const;

export const EntryAppendCopy = {
  day: new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "long" }),
  add: "내역 추가",
  review: "확인 후 추가",
  copied: (date: string, cancelled: boolean) =>
    `${date} · ${cancelled ? "복사한 결제 취소" : "복사한 결제"}`,
  count: (count: number) => `${count.toLocaleString()}건`,
} as const;
